let challengeData = null;
let authenticationToken = null;
let referenceNumber = null;

function setStepActive(stepNumber) {
    document.querySelectorAll('.step').forEach(step => {
        step.classList.remove('active');
    });
    document.getElementById(`step${stepNumber}`).classList.add('active');
}

function setStepCompleted(stepNumber) {
    document.getElementById(`step${stepNumber}`).classList.remove('active', 'error');
    document.getElementById(`step${stepNumber}`).classList.add('completed');
}

function setStepError(stepNumber) {
    document.getElementById(`step${stepNumber}`).classList.remove('active', 'completed');
    document.getElementById(`step${stepNumber}`).classList.add('error');
}

function showResponse(elementId, data, isError = false) {
    const element = document.getElementById(elementId);
    element.style.display = 'block';
    const pre = element.querySelector('pre');
    pre.textContent = JSON.stringify(data, null, 2);
    
    if (isError) {
        pre.style.color = '#ff5252';
    } else {
        pre.style.color = '#aed581';
    }
}

function addTimestamp(message) {
    const now = new Date().toLocaleTimeString('tr-TR');
    console.log(`[${now}] ${message}`);
}

async function getChallenge() {
    try {
        setStepActive(2);
        const btn = document.getElementById('getChallengeBtn');
        btn.disabled = true;
        btn.innerHTML = 'Challenge alınıyor... <span class="loader"></span>';
        
        addTimestamp('Challenge istegi gönderiliyor...');
        
        const response = await fetch('http://localhost:3000/api/challenge');
        const data = await response.json();
        
        if (response.ok) {
            challengeData = data;
            showResponse('challengeResponse', data);
            setStepCompleted(2);
            
            document.getElementById('authenticateBtn').disabled = false;
            
            addTimestamp('Challenge başarıyla alındı');
            console.log('Full challenge data:', data);
            console.log('Challenge:', data.challenge);
            console.log('Timestamp:', data.timestamp || 'timestamp field not found!');
            
            btn.innerHTML = '✅ Challenge Alındı';
            btn.classList.add('success');
        } else {
            throw new Error(data.error || 'Challenge alınamadı');
        }
        
    } catch (error) {
        console.error('Challenge error:', error);
        showResponse('challengeResponse', { error: error.message }, true);
        setStepError(2);
        
        const btn = document.getElementById('getChallengeBtn');
        btn.innerHTML = 'Tekrar Dene';
        btn.disabled = false;
    }
}

async function authenticate() {
    try {
        setStepActive(3);
        const btn = document.getElementById('authenticateBtn');
        btn.disabled = true;
        btn.innerHTML = 'Kimlik doğrulanıyor... <span class="loader"></span>';
        
        const ksefToken = document.getElementById('ksefToken').value.trim();
        
        if (!ksefToken) {
            throw new Error('Lütfen KSeF token giriniz');
        }
        
        if (!challengeData) {
            throw new Error('Önce challenge alınmalı');
        }
        
        addTimestamp('Token şifreleniyor...');
        
        // Timestamp değerini kontrol et ve doğru formatı kullan
        console.log('Challenge data for encryption:', challengeData);
        const timestampValue = challengeData.timestamp || new Date().toISOString();
        const timestampMs = new Date(timestampValue).getTime();
        console.log('Using timestamp:', timestampValue, 'Ms:', timestampMs);
        
        const encryptResponse = await fetch('http://localhost:3000/api/encrypt-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                token: ksefToken,
                timestamp: timestampMs
            })
        });
        
        const { encryptedToken } = await encryptResponse.json();
        
        addTimestamp('Token şifrelendi, kimlik doğrulama isteği gönderiliyor...');
        console.log('Encrypted token length:', encryptedToken.length);
        
        const authRequest = {
            challenge: challengeData.challenge,
            context: {
                type: "nip",
                identifier: "5272741322"
            },
            encryptedToken: encryptedToken
        };
        
        const authResponse = await fetch('http://localhost:3000/api/auth/ksef-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(authRequest)
        });
        
        const authData = await authResponse.json();
        
        if (authResponse.ok) {
            authenticationToken = authData.authenticationToken;
            referenceNumber = authData.referenceNumber;
            
            showResponse('authResponse', authData);
            setStepCompleted(3);
            
            document.getElementById('checkStatusBtn').disabled = false;
            
            addTimestamp('Kimlik doğrulama isteği başarılı');
            console.log('Authentication Token:', authenticationToken);
            console.log('Reference Number:', referenceNumber);
            
            btn.innerHTML = '✅ Kimlik Doğrulandı';
            btn.classList.add('success');
            
            setTimeout(() => checkStatus(), 2000);
            
        } else {
            throw new Error(authData.error || 'Kimlik doğrulama başarısız');
        }
        
    } catch (error) {
        console.error('Auth error:', error);
        showResponse('authResponse', { error: error.message }, true);
        setStepError(3);
        
        const btn = document.getElementById('authenticateBtn');
        btn.innerHTML = 'Tekrar Dene';
        btn.disabled = false;
    }
}

async function checkStatus() {
    try {
        setStepActive(4);
        const btn = document.getElementById('checkStatusBtn');
        btn.disabled = true;
        btn.innerHTML = 'Durum kontrol ediliyor... <span class="loader"></span>';
        
        const statusIndicator = document.getElementById('statusIndicator');
        statusIndicator.style.display = 'inline-block';
        statusIndicator.className = 'status-indicator pending';
        
        if (!authenticationToken || !referenceNumber) {
            throw new Error('Authentication token veya reference number eksik');
        }
        
        addTimestamp('Durum sorgulanıyor...');
        
        const checkStatusRecursive = async () => {
            const response = await fetch(`http://localhost:3000/api/auth/status/${referenceNumber}`, {
                headers: {
                    'Authorization': `Bearer ${authenticationToken}`
                }
            });
            
            const statusData = await response.json();
            
            if (response.ok) {
                showResponse('statusResponse', statusData);
                
                if (statusData.status === 'PENDING') {
                    addTimestamp('Durum: PENDING - 2 saniye sonra tekrar kontrol edilecek...');
                    setTimeout(checkStatusRecursive, 2000);
                    
                } else if (statusData.status === 'SUCCESS') {
                    statusIndicator.className = 'status-indicator success';
                    setStepCompleted(4);
                    
                    document.getElementById('getTokenBtn').disabled = false;
                    
                    addTimestamp('Durum: SUCCESS - Kimlik doğrulama tamamlandı!');
                    
                    btn.innerHTML = '✅ Doğrulama Başarılı';
                    btn.classList.add('success');
                    
                    setTimeout(() => getAccessToken(), 1000);
                    
                } else {
                    throw new Error(`Beklenmeyen durum: ${statusData.status}`);
                }
                
            } else {
                throw new Error(statusData.error || 'Durum kontrolü başarısız');
            }
        };
        
        await checkStatusRecursive();
        
    } catch (error) {
        console.error('Status error:', error);
        showResponse('statusResponse', { error: error.message }, true);
        setStepError(4);
        
        const statusIndicator = document.getElementById('statusIndicator');
        statusIndicator.className = 'status-indicator error';
        
        const btn = document.getElementById('checkStatusBtn');
        btn.innerHTML = 'Tekrar Dene';
        btn.disabled = false;
    }
}

async function getAccessToken() {
    try {
        setStepActive(5);
        const btn = document.getElementById('getTokenBtn');
        btn.disabled = true;
        btn.innerHTML = 'Access token alınıyor... <span class="loader"></span>';
        
        if (!authenticationToken) {
            throw new Error('Authentication token eksik');
        }
        
        addTimestamp('Access token istegi gönderiliyor...');
        
        const response = await fetch('http://localhost:3000/api/auth/token/redeem', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authenticationToken}`
            }
        });
        
        const tokenData = await response.json();
        
        if (response.ok) {
            showResponse('tokenResponse', tokenData);
            setStepCompleted(5);
            
            localStorage.setItem('ksef_access_token', tokenData.accessToken);
            localStorage.setItem('ksef_refresh_token', tokenData.refreshToken);
            
            document.getElementById('finalAccessToken').textContent = tokenData.accessToken;
            document.getElementById('finalRefreshToken').textContent = tokenData.refreshToken;
            document.getElementById('finalTokens').style.display = 'block';
            
            addTimestamp('Access token başarıyla alındı ve kaydedildi!');
            console.log('Access Token:', tokenData.accessToken);
            console.log('Refresh Token:', tokenData.refreshToken);
            
            btn.innerHTML = '✅ Token Alındı';
            btn.classList.add('success');
            
            alert('🎉 Kimlik doğrulama başarılı! Token\'lar localStorage\'a kaydedildi.');
            
        } else {
            throw new Error(tokenData.error || 'Access token alınamadı');
        }
        
    } catch (error) {
        console.error('Token error:', error);
        showResponse('tokenResponse', { error: error.message }, true);
        setStepError(5);
        
        const btn = document.getElementById('getTokenBtn');
        btn.innerHTML = 'Tekrar Dene';
        btn.disabled = false;
    }
}

async function runFullAuthentication() {
    try {
        await getChallenge();
        setTimeout(async () => {
            await authenticate();
        }, 1000);
    } catch (error) {
        console.error('Full authentication error:', error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    addTimestamp('Uygulama başlatıldı');
    console.log('KSeF Authentication Test App Ready');
    console.log('Server URL: http://localhost:3000');
    
    const ksefTokenInput = document.getElementById('ksefToken');
    if (ksefTokenInput.value) {
        console.log('Token hazır:', ksefTokenInput.value.substring(0, 20) + '...');
    }
});