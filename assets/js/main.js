document.addEventListener('DOMContentLoaded', () => {
    // --- FIREBASE CONFIGURATION ---
    const firebaseConfig = {
        apiKey: "AIzaSyDYqIMA_kUr-H1NYSXoEnk_R82g38QorZ0",
        authDomain: "mc-timeline-hub.firebaseapp.com",
        projectId: "mc-timeline-hub",
        storageBucket: "mc-timeline-hub.appspot.com",
        messagingSenderId: "36395941598",
        appId: "1:36395941598:web:6d5cf62e48dd29d7980c4f"
    };

    firebase.initializeApp(firebaseConfig);
    const db = firebase.firestore();
    
    // --- GLOBAL STATE ---
    let currentUserInfo = null;
    let currentTaskId = null;
    let unsubscribeListener = null;
    let editingCommentId = null;
    let currentProjectId = null;

    // --- ELEMENT SELECTORS ---
    const commentModal = document.getElementById('comment-modal');
    const welcomeModal = document.getElementById('welcome-modal');
    const reLoginModal = document.getElementById('re-login-modal');
    const updateProfileModal = document.getElementById('update-profile-modal');
    const editCommentModal = document.getElementById('edit-comment-modal');
    const fullImageViewerModal = document.getElementById('full-image-viewer-modal');
    const commentForm = document.getElementById('comment-form');
    const welcomeForm = document.getElementById('welcome-form');
    const reLoginForm = document.getElementById('re-login-form');
    const updateProfileForm = document.getElementById('update-profile-form');
    const editCommentForm = document.getElementById('edit-comment-form');
    const userProfileButton = document.getElementById('user-profile-button');
    const closeUpdateModalBtn = document.getElementById('close-update-modal');
    const closeModalBtn = document.getElementById('close-modal');
    const closeEditModalBtn = document.getElementById('close-edit-modal');
    const closeViewerModalBtn = document.getElementById('close-viewer-modal');
    const navUsername = document.getElementById('nav-username');
    const navDesignation = document.getElementById('nav-designation');
    const timelineContainer = document.getElementById('timeline-container');
    const projectTitleEl = document.getElementById('project-title');
    const projectDescriptionEl = document.getElementById('project-description');
    const landingPage = document.getElementById('landing-page');
    const timelineView = document.getElementById('timeline-view');

    // --- DEVICE & USER INFO FUNCTIONS ---
    async function getDeviceInfo() {
        try {
            const ipResponse = await fetch('https://api.ipify.org?format=json');
            if (!ipResponse.ok) throw new Error('IP API response not ok.');
            const ipData = await ipResponse.json();
            return { ipAddress: ipData.ip, screenSize: `${window.screen.width}x${window.screen.height}`, userAgent: navigator.userAgent };
        } catch (error) {
            console.error("Could not fetch device info:", error);
            Swal.fire({ icon: 'error', title: 'Network Error', text: 'Could not verify your network connection.', background: '#1f2937', color: '#e5e7eb' });
            return null;
        }
    }

    // --- USER LOGIN & PROFILE MANAGEMENT ---
    async function handleUserLogin() {
        reLoginModal.classList.remove('hidden');
        reLoginModal.classList.add('flex');
    }

    reLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const button = e.submitter;
        button.disabled = true;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying...';

        const username = document.getElementById('re-login-username').value.trim();
        if (!username) {
            Swal.fire({ title: 'Oops...', text: 'Username cannot be empty.', icon: 'error', background: '#1f2937', color: '#e5e7eb' });
            button.disabled = false;
            button.textContent = 'Continue';
            return;
        }

        const newDeviceInfo = await getDeviceInfo();
        if (!newDeviceInfo) {
            button.disabled = false;
            button.textContent = 'Continue';
            return;
        }

        const userRef = db.collection('users').doc(username);
        const userDoc = await userRef.get();
        const ipQuery = await db.collection('users').where("deviceInfo.ipAddress", "==", newDeviceInfo.ipAddress).get();

        if (userDoc.exists) {
            const savedData = userDoc.data();
            if (savedData.deviceInfo && savedData.deviceInfo.ipAddress !== newDeviceInfo.ipAddress) {
                await Swal.fire({ title: 'New Location', text: 'Successfully updated your device information.', icon: 'success', background: '#1f2937', color: '#e5e7eb' });
                await userRef.update({ deviceInfo: newDeviceInfo, lastLogin: firebase.firestore.FieldValue.serverTimestamp() });
                const userData = { ...savedData, deviceInfo: newDeviceInfo };
                proceedToApp(userData);
            } else {
                proceedToApp(savedData);
            }
        } else if (!ipQuery.empty) {
            const existingUser = ipQuery.docs[0].data();
            await Swal.fire({ title: 'Account Found', text: `This device is linked to "${existingUser.username}". Please use that username to log in.`, icon: 'info', background: '#1f2937', color: '#e5e7eb' });
        } else {
            reLoginModal.classList.add('hidden');
            welcomeModal.classList.remove('hidden');
            welcomeModal.classList.add('flex');
            document.getElementById('welcome-username').value = username;
        }

        button.disabled = false;
        button.textContent = 'Continue';
    });
    
    welcomeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const button = e.submitter;
        button.disabled = true;
        button.textContent = 'Saving...';
        const username = document.getElementById('welcome-username').value.trim();
        const designation = document.getElementById('welcome-designation').value.trim();
        const deviceInfo = await getDeviceInfo();

        if (!deviceInfo || !designation) {
            Swal.fire({ title: 'Oops...', text: 'Please fill out all fields.', icon: 'error', background: '#1f2937', color: '#e5e7eb' });
            button.disabled = false;
            button.textContent = 'Save and Enter';
            return;
        }
        
        const newUserInfo = { username, designation, deviceInfo, createdAt: firebase.firestore.FieldValue.serverTimestamp() };
        await db.collection('users').doc(username).set(newUserInfo);
        proceedToApp(newUserInfo);
    });

    function proceedToApp(userInfo) {
        currentUserInfo = userInfo;
        updateNavUI(userInfo);
        reLoginModal.classList.add('hidden');
        welcomeModal.classList.add('hidden');
        userProfileButton.classList.remove('hidden');
        userProfileButton.classList.add('flex');
    }

    function updateNavUI(userInfo) {
        navUsername.textContent = userInfo.username;
        navDesignation.textContent = userInfo.designation;
    }

    userProfileButton.addEventListener('click', () => {
        document.getElementById('update-username').value = currentUserInfo.username;
        document.getElementById('update-designation').value = currentUserInfo.designation;
        updateProfileModal.classList.remove('hidden');
        updateProfileModal.classList.add('flex');
    });

    updateProfileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newUsername = document.getElementById('update-username').value.trim();
        const newDesignation = document.getElementById('update-designation').value.trim();
        await db.collection('users').doc(newUsername).update({ designation: newDesignation });
        currentUserInfo.designation = newDesignation;
        updateNavUI(currentUserInfo);
        updateProfileModal.classList.add('hidden');
        Swal.fire({ title: 'Success!', text: 'Profile updated successfully.', icon: 'success', background: '#1f2937', color: '#e5e7eb' });
    });

    closeUpdateModalBtn.addEventListener('click', () => updateProfileModal.classList.add('hidden'));

    // --- TIMELINE BUILDER (DYNAMIC) ---
    async function buildAndAnimateTimeline(projectId) {
        const projectDoc = await db.collection('projects').doc(projectId).get();
        if (!projectDoc.exists) {
            landingPage.classList.remove('hidden');
            timelineView.classList.add('hidden');
            landingPage.querySelector('p').textContent = 'Error: Project not found. Please check the link provided by the administrator.';
            landingPage.querySelector('h2').textContent = 'Project Not Found';
            return;
        }
        
        landingPage.classList.add('hidden');
        timelineView.classList.remove('hidden');

        const projectData = projectDoc.data();
        projectTitleEl.textContent = projectData.title;
        projectDescriptionEl.textContent = projectData.description;

        db.collection('projects').doc(projectId).collection('tasks').orderBy('date', 'asc').onSnapshot(snapshot => {
            timelineContainer.innerHTML = '';
            const tasks = [];
            snapshot.forEach(doc => tasks.push({ id: doc.id, ...doc.data() }));

            if (tasks.length === 0) {
                timelineContainer.innerHTML = '<p class="text-center text-gray-500">No tasks have been added to this project yet.</p>';
                return;
            }

            tasks.forEach((task, index) => {
                const isOdd = index % 2 === 0;
                let statusIconHtml = task.status === 'finish' ? '<i class="fa-solid fa-check"></i>' : task.status === 'ongoing' ? '<i class="fa-solid fa-hourglass-half"></i>' : '<i class="fa-solid fa-xmark"></i>';
                const taskDate = task.date.toDate();
                const formattedDate = taskDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
                const formattedTime = `${taskDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} PHT`;
                const notificationHTML = `<div class="comment-notification" id="notif-${task.id}" style="display: none;"><i class="fa-solid fa-bell"></i><span class="tooltip">New Comment</span></div>`;
                
                const cardHTML = `
                    <div class="timeline-card">
                        ${notificationHTML}
                        <div class="card-pointer"></div>
                        <div class="date-mobile">${formattedDate} &ndash; ${formattedTime}</div>
                        <h3 class="text-xl font-semibold text-white">${task.title}</h3>
                        <p class="mt-2 text-gray-300 break-words">${task.description}</p>
                        <div class="mt-4 text-sm text-gray-400">Remarks: ${task.remarks || 'No remarks.'}</div>
                        <div class="card-footer">
                            <button class="open-modal-btn" data-task-id="${task.id}" data-task-title="${task.title}" data-task-description="${task.description}">
                               View Details & Comments
                            </button>
                        </div>
                    </div>`;
                
                const dateTimeHTML = `<div class="timeline-date-time">${formattedDate}<br/>${formattedTime}</div>`;
                const timelineItem = document.createElement('div');
                timelineItem.className = `timeline-item relative ${isOdd ? 'left-aligned' : 'right-aligned'}`;
                timelineItem.setAttribute('data-aos', 'fade-up');
                timelineItem.innerHTML = `
                    <div class="timeline-left-content">${isOdd ? cardHTML : dateTimeHTML}</div>
                    <div id="circle-${task.id}" class="timeline-circle"><span class="icon-span">${statusIconHtml}</span></div>
                    <div class="timeline-right-content">${isOdd ? dateTimeHTML : cardHTML}</div>`;
                
                timelineContainer.appendChild(timelineItem);
            });
            
            document.querySelectorAll('.open-modal-btn').forEach(button => {
                button.addEventListener('click', async (event) => {
                    if (!currentUserInfo) {
                        handleUserLogin();
                        return;
                    }
                    const { taskId, taskTitle, taskDescription } = event.currentTarget.dataset;
                    openCommentModal(taskId, taskTitle, taskDescription);
                    await db.collection('projects').doc(currentProjectId).collection('tasks').doc(taskId).set({ hasNewComments: false }, { merge: true });
                });
            });
            
            tasks.forEach(task => {
                db.collection('projects').doc(currentProjectId).collection('tasks').doc(task.id).onSnapshot(doc => {
                    const notifBell = document.getElementById(`notif-${task.id}`);
                    if (notifBell) {
                        notifBell.style.display = doc.exists && doc.data().hasNewComments ? 'flex' : 'none';
                    }
                });
            });

            // GSAP Animations
            gsap.to("#timeline-line", { scrollTrigger: { trigger: timelineContainer, scrub: true, start: "top 20%", end: "bottom 80%" }, height: "100%", ease: "none" });
            document.querySelectorAll('.timeline-circle').forEach((circle, index) => {
                const task = tasks[index];
                const iconSpan = circle.querySelector('.icon-span');
                const bgColor = task.status === 'finish' ? "#3B82F6" : task.status === 'ongoing' ? "#FBBF24" : "#EF4444";
                
                if (index === 0) {
                    gsap.to(circle, { backgroundColor: bgColor, scale: 1.25, duration: 0.5 });
                    gsap.to(iconSpan, { opacity: 1, duration: 0.5 });
                } else {
                    ScrollTrigger.create({ trigger: circle, start: "top 60%", onEnter: () => { gsap.to(circle, { backgroundColor: bgColor, scale: 1.25 }); gsap.to(iconSpan, { opacity: 1 }); }, onLeaveBack: () => { gsap.to(circle, { backgroundColor: '#4b5563', scale: 1 }); gsap.to(iconSpan, { opacity: 0 }); } });
                }
            });
        });
    }

    // --- COMMENT FUNCTIONS ---
    function fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    async function handleCommentSubmit(event) {
        event.preventDefault();
        if (!currentUserInfo) return;

        const sendButton = document.getElementById('send-comment-btn');
        const commentText = document.getElementById('comment-text');
        const imageFile = document.getElementById('comment-image-upload').files[0];

        if (!commentText.value.trim() && !imageFile) return;

        sendButton.disabled = true;
        sendButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        let imageBase64 = null;

        try {
            if (imageFile) {
                if (imageFile.size > 500 * 1024) throw new Error("Image must be < 500KB.");
                imageBase64 = await fileToBase64(imageFile);
            }
            const authorInfo = { username: currentUserInfo.username, designation: currentUserInfo.designation };
            const commentData = { text: commentText.value.trim(), authorInfo, timestamp: firebase.firestore.FieldValue.serverTimestamp(), imageBase64 };
            await db.collection('projects').doc(currentProjectId).collection('tasks').doc(currentTaskId).collection('comments').add(commentData);
            await db.collection('projects').doc(currentProjectId).collection('tasks').doc(currentTaskId).set({ hasNewComments: true }, { merge: true });
            commentForm.reset();
            commentText.style.height = 'auto';
            document.getElementById('image-preview-container').classList.add('hidden');
        } catch (error) {
            Swal.fire({ title: 'Error', text: `Failed to send comment: ${error.message}`, icon: 'error', background: '#1f2937', color: '#e5e7eb' });
        } finally {
            sendButton.disabled = false;
            sendButton.innerHTML = '<i class="fa-solid fa-paper-plane"></i>';
        }
    }

    function listenForComments(taskId) {
        const commentsList = document.getElementById('comments-list');
        const commentQuery = db.collection('projects').doc(currentProjectId).collection('tasks').doc(taskId).collection('comments').orderBy('timestamp', 'desc');

        unsubscribeListener = commentQuery.onSnapshot(snapshot => {
            commentsList.innerHTML = snapshot.empty ? '<p class="text-center text-gray-500 p-8">No comments yet. Be the first!</p>' : '';
            snapshot.forEach(doc => {
                const comment = doc.data();
                const commentId = doc.id;
                const author = comment.authorInfo;
                const isMyMessage = author.username === currentUserInfo.username;
                const commentDate = comment.timestamp?.toDate();
                const formattedTimestamp = commentDate ? `${commentDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} at ${commentDate.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : '';
                
                const container = document.createElement('div');
                container.className = `comment-container ${isMyMessage ? 'my-message' : 'other-message'}`;
                
                const bubble = document.createElement('div');
                bubble.className = 'comment-bubble';
                bubble.dataset.commentId = commentId;
                bubble.dataset.commentText = comment.text;

                let imageHTML = comment.imageBase64 ? `<img src="${comment.imageBase64}" alt="Attachment" class="comment-image-thumbnail">` : '';
                
                let actionMenuHTML = '';
                if (isMyMessage) {
                    actionMenuHTML = `
                        <div class="relative">
                            <button class="action-menu-trigger"><i class="fa-solid fa-ellipsis-vertical"></i></button>
                            <div class="action-dropdown">
                                <button class="action-dropdown-btn edit-btn">Edit</button>
                                <button class="action-dropdown-btn delete-btn">Delete</button>
                            </div>
                        </div>
                    `;
                }

                bubble.innerHTML = `
                    <div class="comment-header">
                        <p class="comment-author">${author.username || 'Anonymous'} <span class="designation">${author.designation || ''}</span></p>
                        ${actionMenuHTML}
                    </div>
                    <div class="comment-content">${comment.text || ''}</div>
                    ${imageHTML}
                    <p class="comment-timestamp">${formattedTimestamp}</p>
                `;
                
                container.appendChild(bubble);
                commentsList.appendChild(container);

                if (isMyMessage) {
                    const trigger = bubble.querySelector('.action-menu-trigger');
                    const dropdown = bubble.querySelector('.action-dropdown');
                    trigger.addEventListener('click', (e) => {
                        e.stopPropagation();
                        document.querySelectorAll('.action-dropdown').forEach(d => { if (d !== dropdown) d.style.display = 'none'; });
                        dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
                    });
                    dropdown.querySelector('.edit-btn').onclick = () => openEditModal(commentId, bubble.dataset.commentText);
                    dropdown.querySelector('.delete-btn').onclick = () => deleteComment(commentId);
                }

                if (comment.imageBase64) {
                    bubble.querySelector('.comment-image-thumbnail').addEventListener('click', () => {
                        openFullImageViewer(comment.imageBase64);
                    });
                }
            });
        });
    }
    
    function openEditModal(commentId, currentText) {
        editingCommentId = commentId;
        document.getElementById('edit-comment-text').value = currentText;
        editCommentModal.classList.remove('hidden');
        editCommentModal.classList.add('flex');
    }
    
    editCommentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newText = document.getElementById('edit-comment-text').value.trim();
        if (!newText || !editingCommentId) return;
        await db.collection('projects').doc(currentProjectId).collection('tasks').doc(currentTaskId).collection('comments').doc(editingCommentId).update({ text: newText });
        editCommentModal.classList.add('hidden');
        editingCommentId = null;
    });

    async function deleteComment(commentId) {
        const result = await Swal.fire({ title: 'Are you sure?', text: "You won't be able to revert this!", icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Yes, delete it!', background: '#1f2937', color: '#e5e7eb' });
        if (result.isConfirmed) {
            await db.collection('projects').doc(currentProjectId).collection('tasks').doc(currentTaskId).collection('comments').doc(commentId).delete();
            Swal.fire({ title: 'Deleted!', text: 'Your comment has been deleted.', icon: 'success', background: '#1f2937', color: '#e5e7eb' });
        }
    }

    function openCommentModal(taskId, taskTitle, taskDescription) {
        currentTaskId = taskId;
        document.getElementById('modal-task-title').textContent = taskTitle;
        document.getElementById('modal-task-description').textContent = taskDescription;
        listenForComments(taskId);
        commentModal.classList.remove('hidden');
        commentModal.classList.add('flex');
    }
    
    function closeCommentModal() {
        if (unsubscribeListener) unsubscribeListener();
        commentModal.classList.add('hidden');
        currentTaskId = null;
        commentForm.reset();
        document.getElementById('image-preview-container').classList.add('hidden');
    }

    function openFullImageViewer(src) {
        document.getElementById('full-image-src').src = src;
        fullImageViewerModal.classList.remove('hidden');
    }

    closeModalBtn.addEventListener('click', closeCommentModal);
    closeEditModalBtn.addEventListener('click', () => editCommentModal.classList.add('hidden'));
    closeViewerModalBtn.addEventListener('click', () => fullImageViewerModal.classList.add('hidden'));
    commentForm.addEventListener('submit', handleCommentSubmit);
    
    const textarea = document.getElementById('comment-text');
    textarea.addEventListener('input', () => {
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
    });

    const imageUpload = document.getElementById('comment-image-upload');
    const imagePreviewContainer = document.getElementById('image-preview-container');
    const imagePreview = document.getElementById('image-preview');
    const removeImagePreview = document.getElementById('remove-image-preview');

    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                imagePreview.src = event.target.result;
                imagePreviewContainer.classList.remove('hidden');
            };
            reader.readAsDataURL(file);
        }
    });

    removeImagePreview.addEventListener('click', () => {
        imageUpload.value = null;
        imagePreview.src = '';
        imagePreviewContainer.classList.add('hidden');
    });

    document.addEventListener('click', () => {
        document.querySelectorAll('.action-dropdown').forEach(d => d.style.display = 'none');
    });

    // --- INITIALIZATION ---
    function initializeApp() {
        const urlParams = new URLSearchParams(window.location.search);
        currentProjectId = urlParams.get('project');

        if (!currentProjectId) {
            landingPage.classList.remove('hidden');
            timelineView.classList.add('hidden');
            return;
        }

        buildAndAnimateTimeline(currentProjectId);
        AOS.init({ once: true, duration: 800 });
        handleUserLogin();
    }

    initializeApp();
});