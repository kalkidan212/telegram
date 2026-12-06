const firebaseConfig = {
  apiKey: "AIzaSyDvpDKNdK3xW4VIQhhyatDWZ6EMl0lkFeA",
  authDomain: "secrater-8e115.firebaseapp.com",
  databaseURL: "https://secrater-8e115-default-rtdb.firebaseio.com",
  projectId: "secrater-8e115",
  storageBucket: "secrater-8e115.firebasestorage.app",
  messagingSenderId: "127837215182",
  appId: "1:127837215182:web:d8d07b48edbbc9ebae739f",
  measurementId: "G-B4M1V3TTWX"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

const SECRET_PASSCODE = "12209"; 
let currentUser = "";
let previousMsgCount = 0;
let editingMessageId = null;

const msgSound = new Audio("https://assets.mixkit.co/active_storage/sfx/2354/2354-preview.mp3");

function login() {
  const nameInput = document.getElementById("user-name").value.trim();
  const passInput = document.getElementById("passcode").value.trim();
  const errorElement = document.getElementById("login-error");

  if (!nameInput) {
    errorElement.innerText = "እባክዎን ስምዎን ያስገቡ";
    return;
  }

  if (passInput !== SECRET_PASSCODE) {
    errorElement.innerText = "የተሳሳተ ሚስጥር ቁጥር!";
    return;
  }

  currentUser = nameInput;
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("chat-screen").classList.remove("hidden");

  setupPresence();
  loadMessages();
  listenForCalls();
}

function setupPresence() {
  const userStatusRef = database.ref("status/" + currentUser);
  userStatusRef.set("online");
  userStatusRef.onDisconnect().set("offline");

  database.ref("status").on("value", (snapshot) => {
    const statuses = snapshot.val();
    if (statuses) {
      let otherUserOnline = false;
      Object.keys(statuses).forEach((user) => {
        if (user !== currentUser && statuses[user] === "online") {
          otherUserOnline = true;
        }
      });
      
      const statusEl = document.getElementById("status-text");
      if (statusEl) {
        if (otherUserOnline) {
          statusEl.innerText = "● Online";
          statusEl.className = "status-indicator online";
        } else {
          statusEl.innerText = "● Offline";
          statusEl.className = "status-indicator offline";
        }
      }
    }
  });
}

function toggleEmojiPopup() {
  const popup = document.getElementById("emoji-popup");
  if (popup) {
    popup.classList.toggle("hidden");
  }
}

function insertEmoji(emoji) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  database.ref("messages").push({
    sender: currentUser,
    text: emoji,
    type: "emoji",
    time: timeStr,
    seen: false,
    timestamp: Date.now()
  });

  const popup = document.getElementById("emoji-popup");
  if (popup) popup.classList.add("hidden");
}

function sendMessage() {
  const input = document.getElementById("message-input");
  let text = input.value.trim();
  if (text === "") return;

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (editingMessageId) {
    // ማንኛውንም መልእክት ማስተካከል (Edit & Save)
    database.ref("messages/" + editingMessageId).update({
      text: text,
      edited: true
    });
    cancelEdit();
  } else {
    database.ref("messages").push({
      sender: currentUser,
      text: text,
      type: "text",
      time: timeStr,
      seen: false,
      timestamp: Date.now()
    });
  }
  input.value = "";
  const popup = document.getElementById("emoji-popup");
  if (popup) popup.classList.add("hidden");
}

function startEdit(key, currentText) {
  editingMessageId = key;
  document.getElementById("message-input").value = currentText;
  const banner = document.getElementById("edit-banner");
  if (banner) banner.classList.remove("hidden");
  document.getElementById("message-input").focus();
}

function cancelEdit() {
  editingMessageId = null;
  document.getElementById("message-input").value = "";
  const banner = document.getElementById("edit-banner");
  if (banner) banner.classList.add("hidden");
}

function deleteMessage(key) {
  database.ref("messages/" + key).remove();
}

function sendMedia(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const base64Data = e.target.result;
    const isVideo = file.type.startsWith("video");
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    database.ref("messages").push({
      sender: currentUser,
      text: base64Data,
      type: isVideo ? "video" : "image",
      time: timeStr,
      seen: false,
      timestamp: Date.now()
    });
  };
  reader.readAsDataURL(file);
  event.target.value = "";
}

// --- Voice Note Recording ---
let mediaRecorder;
let audioChunks = [];
let isRecording = false;

function toggleVoiceRecord() {
  const micBtn = document.getElementById("mic-btn");
  
  if (!isRecording) {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];

      mediaRecorder.ondataavailable = event => {
        audioChunks.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/mp3' });
        const reader = new FileReader();
        reader.onload = function(e) {
          const base64Audio = e.target.result;
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          database.ref("messages").push({
            sender: currentUser,
            text: base64Audio,
            type: "audio",
            time: timeStr,
            seen: false,
            timestamp: Date.now()
          });
        };
        reader.readAsDataURL(audioBlob);
      };

      mediaRecorder.start();
      isRecording = true;
      if (micBtn) micBtn.classList.add("recording");
    }).catch(err => {
      alert("ማይክሮፎን መጠቀም አልተቻለም!");
    });
  } else {
    mediaRecorder.stop();
    isRecording = false;
    if (micBtn) micBtn.classList.remove("recording");
  }
}

function addReaction(messageKey, emoji) {
  database.ref(`messages/${messageKey}/reactions/${currentUser}`).set(emoji);
}

function handleKeyPress(event) {
  if (event.key === "Enter") sendMessage();
}

function loadMessages() {
  const container = document.getElementById("messages-container");
  
  database.ref("messages").on("value", (snapshot) => {
    container.innerHTML = "";
    const data = snapshot.val();
    
    if (data) {
      const keys = Object.keys(data);
      const currentMsgCount = keys.length;

      if (currentMsgCount > previousMsgCount && previousMsgCount !== 0) {
        const lastMsg = data[keys[keys.length - 1]];
        if (lastMsg.sender !== currentUser) {
          msgSound.play().catch(e => console.log(e));
        }
      }
      previousMsgCount = currentMsgCount;

      keys.forEach((key) => {
        const msg = data[key];
        const isMine = msg.sender === currentUser;

        if (!isMine && !msg.seen) {
          database.ref("messages/" + key).update({ seen: true });
        }

        const bubble = document.createElement("div");
        
        if (msg.type === "emoji") {
          bubble.className = `emoji-only-bubble ${isMine ? "mine" : "other"}`;
        } else {
          bubble.className = `message-bubble ${isMine ? "mine" : "other"}`;
        }
        
        // አሁን ሁለቱም ተጠቃሚዎች (የላከውም ሆነ የተላከለት) Edit እና Delete ማድረግ እንዲችሉ ተደርጓል
        let contentHTML = `
          <div class="msg-header-row">
            <span class="sender-name">${msg.sender}</span>
            <div class="msg-actions">
              ${msg.type === 'text' ? `<button class="action-btn" onclick="startEdit('${key}', \`${msg.text}\`)">✏️</button>` : ''}
              <button class="action-btn" onclick="deleteMessage('${key}')">🗑️</button>
            </div>
          </div>
        `;

        if (msg.type === "image") {
          contentHTML += `<img src="${msg.text}" class="chat-media">`;
        } else if (msg.type === "video") {
          contentHTML += `<video src="${msg.text}" controls class="chat-media"></video>`;
        } else if (msg.type === "audio") {
          contentHTML += `<audio src="${msg.text}" controls class="chat-media"></audio>`;
        } else if (msg.type === "emoji") {
          contentHTML += `<div style="font-size: 40px; text-align: center; padding: 2px;">${msg.text}</div>`;
        } else {
          contentHTML += `<div>${msg.text} ${msg.edited ? '<span class="edited-tag">(edited)</span>' : ''}</div>`;
        }

        if (msg.reactions) {
          contentHTML += `<div class="reactions-row">`;
          Object.values(msg.reactions).forEach(emo => {
            contentHTML += `<span class="reaction-pill">${emo}</span>`;
          });
          contentHTML += `</div>`;
        }

        contentHTML += `
          <div class="emoji-picker">
            <button class="emoji-btn" onclick="addReaction('${key}', '❤️')">❤️</button>
            <button class="emoji-btn" onclick="addReaction('${key}', '👍')">👍</button>
            <button class="emoji-btn" onclick="addReaction('${key}', '🔥')">🔥</button>
            <button class="emoji-btn" onclick="addReaction('${key}', '😂')">😂</button>
          </div>
        `;
        
        let tickSymbol = msg.seen ? "✓✓" : "✓";
        let tickClass = msg.seen ? "tick seen" : "tick";

        contentHTML += `
          <div class="msg-footer">
            <span>${msg.time || ''}</span>
            ${isMine ? `<span class="${tickClass}">${tickSymbol}</span>` : ''}
          </div>
        `;

        bubble.innerHTML = contentHTML;
        container.appendChild(bubble);
      });

      container.scrollTop = container.scrollHeight;
    }
  });
}

// --- WebRTC Video Call ---
let localStream;
let remoteStream;
let peerConnection;

const servers = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

async function startVideoCall() {
  document.getElementById("video-container").classList.remove("hidden");
  localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  document.getElementById("local-video").srcObject = localStream;

  peerConnection = new RTCPeerConnection(servers);
  remoteStream = new MediaStream();
  document.getElementById("remote-video").srcObject = remoteStream;

  localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));

  peerConnection.ontrack = event => {
    event.streams[0].getTracks().forEach(track => remoteStream.addTrack(track));
  };

  peerConnection.onicecandidate = event => {
    if (event.candidate) {
      database.ref("call/candidate").set(JSON.stringify(event.candidate));
    }
  };

  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  database.ref("call/offer").set(JSON.stringify(offer));
}

function listenForCalls() {
  database.ref("call/offer").on("value", async snapshot => {
    const data = snapshot.val();
    if (data && !peerConnection) {
      const accept = confirm("የቪዲዮ ኮል ጥሪ መጣ! መቀበል ትፈልጋለህ/ሽ?");
      if (!accept) return;

      document.getElementById("video-container").classList.remove("hidden");
      localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      document.getElementById("local-video").srcObject = localStream;

      peerConnection = new RTCPeerConnection(servers);
      remoteStream = new MediaStream();
      document.getElementById("remote-video").srcObject = remoteStream;

      localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));

      peerConnection.ontrack = event => {
        event.streams[0].getTracks().forEach(track => remoteStream.addTrack(track));
      };

      peerConnection.onicecandidate = event => {
        if (event.candidate) {
          database.ref("call/candidate").set(JSON.stringify(event.candidate));
        }
      };

      await peerConnection.setRemoteDescription(new RTCSessionDescription(JSON.parse(data)));
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      database.ref("call/answer").set(JSON.stringify(answer));
    }
  });

  database.ref("call/answer").on("value", async snapshot => {
    const data = snapshot.val();
    if (data && peerConnection && !peerConnection.currentRemoteDescription) {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(JSON.parse(data)));
    }
  });

  database.ref("call/candidate").on("value", async snapshot => {
    const data = snapshot.val();
    if (data && peerConnection) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(JSON.parse(data)));
      } catch (e) { console.error(e); }
    }
  });
}

function endVideoCall() {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
  }
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  database.ref("call").remove();
  document.getElementById("video-container").classList.add("hidden");
}

function logout() {
  location.reload();
}