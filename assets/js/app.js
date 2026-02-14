/**
 * Send - WebRTC File Transfer (Wildhens Edition)
 */

const API_URL = 'api.php';
const AUTH_URL = 'auth.php';
let CONFIG = { iceServers: [] };

// DOM Elements
const screens = {
    init: document.getElementById('init-screen'),
    auth: document.getElementById('auth-screen'),
    transfer: document.getElementById('transfer-screen')
};

// Auth Elements
const authBtn = document.getElementById('auth-action-btn');
const authStatus = document.getElementById('user-status');
const authTitle = document.getElementById('auth-title');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const toggleAuthModeBtn = document.getElementById('toggle-auth-mode');
const cancelAuthBtn = document.getElementById('cancel-auth-btn');
const authUsernameInput = document.getElementById('auth-username');
const authPasswordInput = document.getElementById('auth-password');

// Main UI Elements
const createBtn = document.getElementById('create-room-btn');
const joinBtn = document.getElementById('join-room-btn');
const joinInput = document.getElementById('join-code-input');
const codeValue = document.getElementById('code-value');
const myDevicesContainer = document.getElementById('my-devices-container');
const deviceList = document.getElementById('device-list');
const roomIdDisplay = document.getElementById('current-room-id');
const fileInput = document.getElementById('file-input');
const dropZone = document.getElementById('drop-zone');
const fileList = document.getElementById('file-list');
const leaveRoomBtn = document.getElementById('leave-room-btn');

// State
let peerConnection;
let dataChannel;
let roomId = null;
let myId = null; // 'host' or 'peer'
let peerId = null; // 'peer' or 'host'
let pollInterval = null;
let isInitiator = false;
let fileQueue = [];
let isSending = false;

// Auth State
let currentUser = null;
let isLoginMode = true;

// Initialization
async function init() {
    try {
        const response = await fetch('config.php');
        const data = await response.json();
        CONFIG.iceServers = data.iceServers;
    } catch (e) {
        console.error('Failed to load config:', e);
    }

    setupEventListeners();
    checkSession();
}

function setupEventListeners() {
    // Auth
    authBtn.addEventListener('click', () => {
        if (currentUser) logout();
        else showAuthScreen();
    });

    cancelAuthBtn.addEventListener('click', () => showScreen('init'));

    toggleAuthModeBtn.addEventListener('click', () => {
        isLoginMode = !isLoginMode;
        authTitle.innerText = isLoginMode ? 'Welcome Back' : 'Create Account';
        authSubmitBtn.innerText = isLoginMode ? 'Login' : 'Register';
        toggleAuthModeBtn.innerText = isLoginMode ? 'No account? Register' : 'Have an account? Login';
    });

    authSubmitBtn.addEventListener('click', handleAuthSubmit);

    // Room
    createBtn.addEventListener('click', createRoom);
    joinBtn.addEventListener('click', joinRoom);
    leaveRoomBtn.addEventListener('click', leaveRoom);

    // Drag & Drop
    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileSelect);

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, highlight, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, unhighlight, false);
    });

    dropZone.addEventListener('drop', handleDrop, false);

    codeValue.addEventListener('click', () => {
        if (roomId) {
            navigator.clipboard.writeText(location.href + '?room=' + roomId);
            alert('Copied link!');
        }
    });

    // Check URL params for room join
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam) {
        joinInput.value = roomParam;
        // Optional: Auto join?
    }
}

// --- Auth Handling ---

async function checkSession() {
    const res = await fetch(AUTH_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'check_session' })
    }).then(r => r.json());

    if (res.status === 'logged_in') {
        currentUser = res.user;
        updateAuthUI();
        startDevicePolling();
    }
}

async function handleAuthSubmit() {
    const username = authUsernameInput.value.trim();
    const password = authPasswordInput.value;

    if (!username || !password) return alert('Please fill in all fields');

    const action = isLoginMode ? 'login' : 'register';

    try {
        const res = await fetch(AUTH_URL, {
            method: 'POST',
            body: JSON.stringify({ action, username, password })
        }).then(r => r.json());

        if (res.status === 'success') {
            if (isLoginMode) {
                currentUser = res.user;
                updateAuthUI();
                showScreen('init');
                startDevicePolling();
            } else {
                alert('Registration successful! Please login.');
                isLoginMode = true;
                toggleAuthModeBtn.click(); // Switch to login view
            }
        } else {
            alert(res.message);
        }
    } catch (e) {
        console.error(e);
        alert('Auth failed');
    }
}

async function logout() {
    await fetch(AUTH_URL, { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
    currentUser = null;
    updateAuthUI();
    location.reload();
}

function updateAuthUI() {
    if (currentUser) {
        authStatus.innerText = currentUser.username;
        authBtn.innerText = 'Logout';
        myDevicesContainer.classList.remove('hidden');
    } else {
        authStatus.innerText = 'Guest';
        authBtn.innerText = 'Login';
        myDevicesContainer.classList.add('hidden');
    }
}

function showAuthScreen() {
    showScreen('auth');
    authUsernameInput.focus();
}

// --- Device Discovery (Auto Join) ---

function startDevicePolling() {
    if (!currentUser) return;
    setInterval(loadMyDevices, 5000); // Check every 5 seconds
    loadMyDevices();
}

async function loadMyDevices() {
    if (roomId) return; // Don't poll if already in a room

    try {
        const res = await apiRequest('get_my_rooms');
        if (res.status === 'success') {
            renderDeviceList(res.rooms);
        }
    } catch (e) {
        console.error(e);
    }
}

function renderDeviceList(rooms) {
    deviceList.innerHTML = '';
    if (rooms.length === 0) {
        deviceList.innerHTML = '<div style="padding:10px; color:#94a3b8; text-align:center;">No active devices found</div>';
        return;
    }

    rooms.forEach(room => {
        const div = document.createElement('div');
        div.className = 'device-item';
        div.innerHTML = `
            <div>
                <div class="device-name">Room ${room.room_code}</div>
                <div class="device-time">${new Date(room.created_at).toLocaleTimeString()}</div>
            </div>
            <div style="color:var(--accent);">Join →</div>
        `;
        div.onclick = () => {
            joinInput.value = room.room_code;
            joinRoom();
        };
        deviceList.appendChild(div);
    });
}


// --- Signaling & Room Logic ---

async function createRoom() {
    createBtn.disabled = true;
    createBtn.innerText = 'Creating...';

    try {
        const res = await apiRequest('create_room');
        roomId = res.room_id;
        myId = 'host';
        peerId = 'peer';
        isInitiator = true;

        codeValue.innerText = roomId;
        createBtn.classList.add('hidden');

        status('Waiting for peer...');
        startPolling();
    } catch (e) {
        alert('Error creating room: ' + e);
        createBtn.disabled = false;
        createBtn.innerText = 'Create Room';
    }
}

async function joinRoom() {
    const code = joinInput.value.trim().toUpperCase();
    if (code.length < 6) return alert('Invalid code');

    joinBtn.disabled = true;
    joinBtn.innerText = 'Joining...';

    const res = await apiRequest('join_room', { room_id: code });
    if (res.status === 'success') {
        roomId = code;
        myId = 'peer';
        peerId = 'host';
        isInitiator = false;

        createPeerConnection();
        await sendSignal({ type: 'join' });

        status('Connecting...');
        startPolling();
    } else {
        alert(res.message || 'Room not found');
        joinBtn.disabled = false;
        joinBtn.innerText = 'Join Room';
    }
}

function leaveRoom() {
    location.reload();
}

async function apiRequest(action, data = {}) {
    // Add timestamp to prevent caching
    const url = API_URL + '?t=' + Date.now();
    const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...data })
    });
    return response.json();
}

async function sendSignal(signal) {
    if (!roomId) return;
    await apiRequest('send_signal', {
        room_id: roomId,
        from: myId,
        to: peerId,
        signal: JSON.stringify(signal)
    });
}

function startPolling() {
    if (pollInterval) clearInterval(pollInterval);
    pollInterval = setInterval(async () => {
        try {
            const res = await apiRequest('get_signals', { room_id: roomId, my_id: myId });
            if (res.messages) {
                for (const msg of res.messages) {
                    handleSignal(JSON.parse(msg.signal));
                }
            }
        } catch (e) {
            console.error("Polling error", e);
        }
    }, 1000);
}

// --- WebRTC ---

async function handleSignal(signal) {
    console.log('Received signal:', signal.type);

    if (signal.type === 'join' && isInitiator) {
        if (!peerConnection) createPeerConnection();
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        sendSignal(peerConnection.localDescription);
        status('Negotiating...');
    }
    else if (signal.type === 'offer') {
        if (!peerConnection) createPeerConnection();
        await peerConnection.setRemoteDescription(new RTCSessionDescription(signal));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        sendSignal(peerConnection.localDescription);
        status('Negotiating...');
    }
    else if (signal.type === 'answer') {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(signal));
        status('Connecting P2P...');
    }
    else if (signal.candidate) {
        try {
            await peerConnection.addIceCandidate(new RTCIceCandidate(signal));
        } catch (e) {
            console.error('Error adding received ice candidate', e);
        }
    }
}

function createPeerConnection() {
    console.log('Creating RTCPeerConnection');
    peerConnection = new RTCPeerConnection(CONFIG);

    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            sendSignal(event.candidate);
        }
    };

    peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
        const state = peerConnection.connectionState;

        if (state === 'connected') {
            status('Connected');
            clearInterval(pollInterval); // Stop polling
            showScreen('transfer');
            roomIdDisplay.innerText = roomId;

            // Resume any paused transfers is handled in sendFile loop

            // Start checking connection quality/type
            monitorConnectionStats();
        }
        else if (state === 'disconnected' || state === 'failed') {
            status('Connection lost. Reconnecting...');

            // Auto-Reconnect Logic
            // 1. Restart polling for signals
            startPolling();

            // 2. If initiator, restart ICE with new offer
            if (isInitiator) {
                // Short timeout to allow state to settle
                setTimeout(async () => {
                    if (peerConnection.signalingState !== 'stable') return;
                    try {
                        const offer = await peerConnection.createOffer({ iceRestart: true });
                        await peerConnection.setLocalDescription(offer);
                        sendSignal(peerConnection.localDescription);
                    } catch (e) {
                        console.error('Reconnect failed', e);
                    }
                }, 1000);
            }

            // Stop monitoring
            if (statsInterval) clearInterval(statsInterval);
        }
    };

    // ... data channel setup ...
    if (isInitiator) {
        dataChannel = peerConnection.createDataChannel("fileTransfer");
        setupDataChannel(dataChannel);
    } else {
        peerConnection.ondatachannel = (event) => {
            dataChannel = event.channel;
            setupDataChannel(dataChannel);
        };
    }
}

let statsInterval = null;
function monitorConnectionStats() {
    if (statsInterval) clearInterval(statsInterval);

    // Check every 2 seconds
    statsInterval = setInterval(async () => {
        if (!peerConnection) return;

        try {
            const stats = await peerConnection.getStats();
            let activePair = null;

            stats.forEach(report => {
                if (report.type === 'transport') {
                    activePair = stats.get(report.selectedCandidatePairId);
                }
            });

            // Fallback for older browsers
            if (!activePair) {
                stats.forEach(report => {
                    if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.selected) {
                        activePair = report;
                    }
                });
            }

            if (activePair) {
                const local = stats.get(activePair.localCandidateId);
                const remote = stats.get(activePair.remoteCandidateId);

                // Determine connection type
                let typeText = 'Unknown';
                let typeColor = '#94a3b8'; // gray

                if (local && remote) {
                    if (local.candidateType === 'host' && remote.candidateType === 'host') {
                        typeText = '⚡ LAN P2P'; // Local Network
                        typeColor = '#22c55e'; // green
                    } else if (local.candidateType === 'relay' || remote.candidateType === 'relay') {
                        typeText = '🌐 Relay (TURN)'; // Slowest
                        typeColor = '#f59e0b'; // orange
                    } else {
                        typeText = '🌍 Internet P2P'; // STUN/NAT
                        typeColor = '#3b82f6'; // blue
                    }
                }

                // Update Badge in UI
                updateConnectionBadge(typeText, typeColor);
            }
        } catch (e) {
            console.log("Stats error", e);
        }
    }, 2000);
}

function updateConnectionBadge(text, color) {
    let badge = document.getElementById('connection-badge');
    if (!badge) {
        // Create if missing
        const container = document.querySelector('.transfer-header');
        badge = document.createElement('span');
        badge.id = 'connection-badge';
        badge.className = 'device-badge';
        badge.style.marginLeft = '10px';
        badge.style.fontSize = '0.8rem';
        container.insertBefore(badge, document.getElementById('leave-room-btn')); // Insert before Leave button
    }
    badge.innerText = text;
    badge.style.backgroundColor = color + '20'; // 20% opacity background
    badge.style.color = color;
    badge.style.border = `1px solid ${color}40`;
}

function setupDataChannel(channel) {
    channel.binaryType = 'arraybuffer';
    channel.onopen = () => status('Data Channel Open');
    channel.onclose = () => status('Data Channel Closed');
    channel.onmessage = handleDataMessage;
}

// --- File Transfer ---

function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
}

function handleFileSelect(e) {
    const files = e.target.files;
    handleFiles(files);
}

function handleFiles(files) {
    if (!dataChannel || dataChannel.readyState !== 'open') {
        alert('Wait for valid connection!');
        return;
    }

    // Add to queue
    for (const file of files) {
        const ui = addFileToList(file.name, file.size, 'upload');
        fileQueue.push({ file, ui });
    }

    processQueue();
}

async function processQueue() {
    if (isSending || fileQueue.length === 0) return;

    isSending = true;
    const item = fileQueue.shift();

    try {
        await sendFile(item.file, item.ui);
    } catch (e) {
        console.error(e);
        // item.ui.updateStatus('Error');
    }

    isSending = false;
    processQueue();
}

const CHUNK_SIZE = 16384; // 16KB (Safe limit for WebRTC)
const MAX_BUFFER = 65536; // 64KB (Keep buffer low to prevent stalls)

async function sendFile(file, ui) {
    return new Promise((resolve, reject) => {
        dataChannel.send(JSON.stringify({
            type: 'meta',
            name: file.name,
            size: file.size,
            mime: file.type
        }));

        const reader = new FileReader();
        let offset = 0;

        // Speed calculation
        let startTime = Date.now();
        let lastUpdate = startTime;

        const readSlice = (o) => {
            // Read 1MB at a time (Balance between IO and Memory)
            const sliceSize = 1024 * 1024;
            const slice = file.slice(o, o + sliceSize);
            reader.readAsArrayBuffer(slice);
        };

        reader.onload = async (e) => {
            const buffer = e.target.result;
            let bufferOffset = 0;

            while (bufferOffset < buffer.byteLength) {

                // 1. Connection Check & Auto-Resume Wait
                if (!dataChannel || dataChannel.readyState !== 'open') {
                    ui.fileMeta.innerText = `${formatBytes(offset)} / ${formatBytes(file.size)} • Paused (Reconnecting...)`;
                    ui.progressBar.classList.add('paused');

                    // Wait for reconnection
                    await new Promise(resolve => {
                        const checkInterval = setInterval(() => {
                            if (dataChannel && dataChannel.readyState === 'open') {
                                clearInterval(checkInterval);
                                ui.progressBar.classList.remove('paused');
                                resolve();
                            }
                        }, 1000);
                    });
                }

                // 2. Backpressure
                while (dataChannel.bufferedAmount > MAX_BUFFER) {
                    await new Promise(r => setTimeout(r, 2));
                }

                try {
                    const chunk = buffer.slice(bufferOffset, bufferOffset + CHUNK_SIZE);
                    dataChannel.send(chunk);
                    bufferOffset += chunk.byteLength;
                    offset += chunk.byteLength;

                    // Update UI
                    const now = Date.now();
                    if (now - lastUpdate > 500) {
                        const progress = (offset / file.size) * 100;
                        // Calculate speed based on recent throughput, not total time (to ignore pause time)
                        // Simple approximation for now
                        const elapsedSinceLast = (now - lastUpdate) / 1000;
                        // const speed = (chunk.byteLength / 1024 / 1024) / elapsedSinceLast; // Instant speed (jittery)
                        // Use overall average for stability, but reset start time on pause? 
                        // Keeping simple: Total Valid Time
                        const elapsedTotal = (now - startTime) / 1000;
                        const speed = (offset / 1024 / 1024) / elapsedTotal;

                        ui.fileMeta.innerText = `${formatBytes(offset)} / ${formatBytes(file.size)} • ${speed.toFixed(1)} MB/s`;
                        ui.progressBar.style.width = progress + '%';
                        lastUpdate = now;
                    }

                } catch (err) {
                    console.warn("Send error, retrying...", err);
                    // Don't reject, just loop back to connection check
                    await new Promise(r => setTimeout(r, 1000));
                }
            }

            if (offset < file.size) {
                readSlice(offset);
            } else {
                ui.progressBar.style.width = '100%';
                ui.fileMeta.innerText = `${formatBytes(file.size)} • Complete`;
                resolve();
            }
        };

        reader.onerror = (err) => reject(err);
        readSlice(0);
    });
}

// Receiving
let receivedSize = 0;
let receiveBuffer = [];
let currentFileMeta = null;
let receiveUi = null;

function handleDataMessage(event) {
    const data = event.data;

    if (typeof data === 'string') {
        try {
            const msg = JSON.parse(data);
            if (msg.type === 'meta') {
                currentFileMeta = msg;
                receiveBuffer = [];
                receivedSize = 0;
                receiveUi = addFileToList(msg.name, msg.size, 'download');
            }
        } catch (e) { }
        return;
    }

    if (data instanceof ArrayBuffer && currentFileMeta) {
        receiveBuffer.push(data);
        receivedSize += data.byteLength;

        const progress = (receivedSize / currentFileMeta.size) * 100;
        if (receiveUi) receiveUi.progressBar.style.width = progress + '%';

        if (receivedSize >= currentFileMeta.size) {
            saveFile();
        }
    }
}

function saveFile() {
    const blob = new Blob(receiveBuffer, { type: currentFileMeta.mime });

    // Auto download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFileMeta.name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 100);

    currentFileMeta = null;
    receiveBuffer = [];
    receivedSize = 0;
    receiveUi = null;
}

// Helper Functions

function addFileToList(name, size, type = 'upload') {
    const div = document.createElement('div');
    div.className = 'file-item';

    div.innerHTML = `
        <div class="file-icon">${type === 'upload' ? '📤' : '📥'}</div>
        <div class="file-info">
            <div class="file-name">${name}</div>
            <div class="file-meta">${formatBytes(size)} • ${type === 'upload' ? 'Sending' : 'Receiving'}</div>
        </div>
        <div class="progress-bar"></div>
    `;

    fileList.appendChild(div);
    fileList.scrollTop = fileList.scrollHeight;

    return {
        element: div,
        progressBar: div.querySelector('.progress-bar'),
        fileMeta: div.querySelector('.file-meta')
    };
}

function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

function highlight() { dropZone.classList.add('hover'); }
function unhighlight() { dropZone.classList.remove('hover'); }

function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.add('hidden'));
    screens[screenName].classList.remove('hidden');
}

function status(msg) {
    // console.log(msg);
}

init();
