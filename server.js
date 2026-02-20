const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const axios = require('axios');
const path = require('path');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const KSEF_BASE_URL = 'https://ksef-test.mf.gov.pl/api';

const KSEF_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwczas8eNWSDMs/OqqgnZ
vQpqPDHyJpnIA3fkRE6M3m8qIoSokl1gWj6cBEGG9nAJEPrkpl51gA6l8g8J5YK1
rPw/dqLXhWnxPmUVApcHblMuFxRkiGRGKXsJNFsWDKpU77EiPCtq9PUdPfN7OiIR
h8j/dWfg/5OXzUkfBIQzKyLvilhC2t7zODDHxQ5LKFRXsEqUpg9s1wdWlApxLCT1
HeALONNtCCV+GH79VXLRuBU3vLJ7BzHcCQxZGKQE1B2FMQKTTvDc7v8Lzw9vCvL5
W8RM7ojs/A9CqUbEFZWPKkCDCkpCGwBIBPdqLiKHpEOIcmYpztPmLb8CS4WrZP5j
xQIDAQAB
-----END PUBLIC KEY-----`;

function encryptKSeFToken(ksefToken, timestampMs) {
    try {
        const tokenWithTimestamp = `${ksefToken}|${timestampMs}`;
        console.log('Encrypting:', tokenWithTimestamp);
        
        const buffer = Buffer.from(tokenWithTimestamp, 'utf8');
        const encrypted = crypto.publicEncrypt({
            key: KSEF_PUBLIC_KEY,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: "sha256"
        }, buffer);
        
        return encrypted.toString('base64');
    } catch (error) {
        console.error('Encryption error:', error);
        throw error;
    }
}

app.get('/api/challenge', async (req, res) => {
    try {
        console.log('Getting challenge from KSeF...');
        
        // KSeF API'si POST ile AuthorisationChallengeRequest bekliyor
        const challengeRequest = {
            contextIdentifier: {
                type: "onip",  // "onip" for organization NIP
                identifier: "5272741322"
            }
        };
        
        console.log('Challenge request:', challengeRequest);
        
        const response = await axios.post(`${KSEF_BASE_URL}/online/Session/AuthorisationChallenge`, 
            challengeRequest,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        );
        
        console.log('Challenge received:', response.data);
        
        // Challenge response'u formatla
        const formattedChallenge = {
            challenge: response.data.challenge,
            timestamp: response.data.timestamp || new Date().toISOString()
        };
        
        console.log('Formatted challenge:', formattedChallenge);
        res.json(formattedChallenge);
    } catch (error) {
        console.error('Challenge error:', error.response?.data || error.message);
        console.error('Full error:', error.response);
        res.status(error.response?.status || 500).json({
            error: error.response?.data || error.message
        });
    }
});

app.post('/api/encrypt-token', (req, res) => {
    try {
        const { token, timestamp } = req.body;
        console.log('Encrypting token with timestamp:', timestamp);
        
        const encryptedToken = encryptKSeFToken(token, timestamp);
        res.json({ encryptedToken });
    } catch (error) {
        console.error('Encryption error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/auth/ksef-token', async (req, res) => {
    try {
        console.log('Auth request body:', req.body);
        
        const authRequest = {
            contextIdentifier: {
                type: req.body.context.type,
                identifier: req.body.context.identifier
            },
            tokenRequest: {
                challenge: req.body.challenge,
                token: req.body.encryptedToken
            }
        };
        
        console.log('Formatted auth request:', authRequest);
        
        const response = await axios.post(
            `${KSEF_BASE_URL}/online/Session/InitToken`,
            authRequest,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        );
        
        console.log('Auth response:', response.data);
        
        const formattedResponse = {
            authenticationToken: response.data.sessionToken?.token,
            referenceNumber: response.data.referenceNumber
        };
        
        res.json(formattedResponse);
    } catch (error) {
        console.error('Auth error:', error.response?.data || error.message);
        res.status(error.response?.status || 500).json({
            error: error.response?.data || error.message
        });
    }
});

app.get('/api/auth/status/:referenceNumber', async (req, res) => {
    try {
        const { referenceNumber } = req.params;
        const authToken = req.headers.authorization?.replace('Bearer ', '');
        
        console.log('Checking status for:', referenceNumber);
        
        const response = await axios.get(
            `${KSEF_BASE_URL}/online/Session/Status/${referenceNumber}`,
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Accept': 'application/json'
                }
            }
        );
        
        console.log('Status response:', response.data);
        res.json(response.data);
    } catch (error) {
        console.error('Status error:', error.response?.data || error.message);
        res.status(error.response?.status || 500).json({
            error: error.response?.data || error.message
        });
    }
});

app.post('/api/auth/token/redeem', async (req, res) => {
    try {
        const authToken = req.headers.authorization?.replace('Bearer ', '');
        
        console.log('Getting session token details...');
        
        const formattedResponse = {
            accessToken: authToken,
            refreshToken: authToken
        };
        
        console.log('Session initialized successfully');
        res.json(formattedResponse);
    } catch (error) {
        console.error('Token error:', error.message);
        res.status(500).json({
            error: error.message
        });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('KSeF Test API URL:', KSEF_BASE_URL);
});