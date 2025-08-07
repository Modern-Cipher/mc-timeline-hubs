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
    let currentProjectId = null;

    // --- ELEMENT SELECTORS ---
    const usersTableBody = document.getElementById('users-table-body');
    const projectsTableBody = document.getElementById('projects-table-body');
    const tasksTableBody = document.getElementById('tasks-table-body');
    
    const projectModal = document.getElementById('project-modal');
    const taskModal = document.getElementById('task-modal');
    
    const projectForm = document.getElementById('project-form');
    const taskForm = document.getElementById('task-form');
    
    const addProjectBtn = document.getElementById('add-project-btn');
    const addTaskBtn = document.getElementById('add-task-btn');
    
    const closeProjectModalBtn = document.getElementById('close-project-modal');
    const closeTaskModalBtn = document.getElementById('close-task-modal');
    
    const projectModalTitle = document.getElementById('project-modal-title');
    const taskModalTitle = document.getElementById('task-modal-title');
    const taskManagementSection = document.getElementById('task-management');
    const currentProjectTitleSpan = document.getElementById('current-project-title');

    // --- PROJECT MANAGEMENT ---
    function fetchProjects() {
        db.collection('projects').onSnapshot(snapshot => {
            projectsTableBody.innerHTML = '';
            if (snapshot.empty) {
                projectsTableBody.innerHTML = '<tr><td colspan="3" class="p-4 text-center">No projects found. Click "Create New Project".</td></tr>';
                return;
            }
            snapshot.forEach(doc => {
                const project = doc.data();
                const tr = document.createElement('tr');
                
                // === ITO ANG MAHALAGANG PAGBABAGO (GITHUB PAGES LINK FIX) ===
                const path = window.location.pathname.split('/').slice(0, -1).join('/');
                const shareLink = `${window.location.origin}${path}/index.html?project=${doc.id}`;
                // ==========================================================

                tr.innerHTML = `
                    <td class="p-4 font-bold">${project.title}</td>
                    <td class="p-4"><input type="text" value="${shareLink}" class="bg-gray-700 p-1 rounded w-full" readonly></td>
                    <td class="p-4 flex gap-2">
                        <button class="action-btn copy-link" data-link="${shareLink}" title="Copy Link"><i class="fa-solid fa-copy"></i></button>
                        <button class="action-btn manage-tasks" data-id="${doc.id}" data-title="${project.title}" title="Manage Tasks"><i class="fa-solid fa-list-check"></i></button>
                        <button class="action-btn edit-project" data-id="${doc.id}" title="Edit Project"><i class="fa-solid fa-pencil"></i></button>
                        <button class="action-btn delete-project" data-id="${doc.id}" title="Delete Project"><i class="fa-solid fa-trash"></i></button>
                    </td>
                `;
                projectsTableBody.appendChild(tr);
            });
        });
    }

    function openProjectModal(project = null) {
        projectForm.reset();
        if (project) {
            projectModalTitle.textContent = 'Edit Project';
            document.getElementById('project-id').value = project.id;
            document.getElementById('project-title-input').value = project.title;
            document.getElementById('project-description-input').value = project.description;
        } else {
            projectModalTitle.textContent = 'Create New Project';
            document.getElementById('project-id').value = '';
        }
        projectModal.classList.remove('hidden');
    }

    addProjectBtn.addEventListener('click', () => openProjectModal());
    closeProjectModalBtn.addEventListener('click', () => projectModal.classList.add('hidden'));

    projectForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('project-id').value;
        const projectData = {
            title: document.getElementById('project-title-input').value,
            description: document.getElementById('project-description-input').value,
        };

        if (id) {
            await db.collection('projects').doc(id).update(projectData);
        } else {
            await db.collection('projects').add(projectData);
        }
        projectModal.classList.add('hidden');
        Swal.fire({ title: 'Success!', text: `Project has been ${id ? 'updated' : 'created'}.`, icon: 'success', background: '#1f2937', color: '#e5e7eb' });
    });

    projectsTableBody.addEventListener('click', async (e) => {
        const button = e.target.closest('.action-btn');
        if (!button) return;

        const id = button.dataset.id;
        if (button.classList.contains('copy-link')) {
            navigator.clipboard.writeText(button.dataset.link);
            Swal.fire({ title: 'Copied!', text: 'Project link copied to clipboard.', icon: 'success', background: '#1f2937', color: '#e5e7eb', timer: 1500, showConfirmButton: false });
        } else if (button.classList.contains('manage-tasks')) {
            currentProjectId = id;
            currentProjectTitleSpan.textContent = button.dataset.title;
            taskManagementSection.classList.remove('hidden');
            fetchTasks(currentProjectId);
        } else if (button.classList.contains('edit-project')) {
            const doc = await db.collection('projects').doc(id).get();
            openProjectModal({ id: doc.id, ...doc.data() });
        } else if (button.classList.contains('delete-project')) {
            const result = await Swal.fire({ title: 'Are you sure?', text: `This will delete the entire project and all its tasks.`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Yes, delete it!', background: '#1f2937', color: '#e5e7eb' });
            if (result.isConfirmed) {
                await db.collection('projects').doc(id).delete();
                Swal.fire({ title: 'Deleted!', text: 'Project has been deleted.', icon: 'success', background: '#1f2937', color: '#e5e7eb' });
                taskManagementSection.classList.add('hidden');
            }
        }
    });

    // --- TASK MANAGEMENT ---
    function fetchTasks(projectId) {
        db.collection('projects').doc(projectId).collection('tasks').orderBy('date', 'asc').onSnapshot(snapshot => {
            tasksTableBody.innerHTML = '';
            if (snapshot.empty) {
                tasksTableBody.innerHTML = '<tr><td colspan="4" class="p-4 text-center">No tasks found for this project.</td></tr>';
                return;
            }
            snapshot.forEach(doc => {
                const task = doc.data();
                const taskDate = task.date.toDate();
                const formattedDate = `${taskDate.toLocaleDateString()} ${taskDate.toLocaleTimeString()}`;
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="p-4">${task.title}</td>
                    <td class="p-4">${formattedDate}</td>
                    <td class="p-4">${task.status}</td>
                    <td class="p-4 flex gap-2">
                        <button class="action-btn edit-task" data-id="${doc.id}" title="Edit Task"><i class="fa-solid fa-pencil"></i></button>
                        <button class="action-btn delete-task" data-id="${doc.id}" title="Delete Task"><i class="fa-solid fa-trash"></i></button>
                    </td>
                `;
                tasksTableBody.appendChild(tr);
            });
        });
    }
    
    function openTaskModal(task = null) {
        taskForm.reset();
        if (task) {
            taskModalTitle.textContent = 'Edit Task';
            document.getElementById('task-id').value = task.id;
            document.getElementById('task-title').value = task.title;
            document.getElementById('task-description').value = task.description;
            document.getElementById('task-remarks').value = task.remarks;
            const taskDate = task.date.toDate();
            const year = taskDate.getFullYear();
            const month = String(taskDate.getMonth() + 1).padStart(2, '0');
            const day = String(taskDate.getDate()).padStart(2, '0');
            const hours = String(taskDate.getHours()).padStart(2, '0');
            const minutes = String(taskDate.getMinutes()).padStart(2, '0');
            document.getElementById('task-date').value = `${year}-${month}-${day}T${hours}:${minutes}`;
            document.getElementById('task-status').value = task.status;
        } else {
            taskModalTitle.textContent = 'Add New Task';
            document.getElementById('task-id').value = '';
        }
        taskModal.classList.remove('hidden');
    }

    addTaskBtn.addEventListener('click', () => openTaskModal());
    closeTaskModalBtn.addEventListener('click', () => taskModal.classList.add('hidden'));

    taskForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('task-id').value;
        const taskData = {
            title: document.getElementById('task-title').value,
            description: document.getElementById('task-description').value,
            remarks: document.getElementById('task-remarks').value,
            date: firebase.firestore.Timestamp.fromDate(new Date(document.getElementById('task-date').value)),
            status: document.getElementById('task-status').value,
        };

        const taskRef = db.collection('projects').doc(currentProjectId).collection('tasks');
        if (id) {
            await taskRef.doc(id).update(taskData);
        } else {
            await taskRef.add(taskData);
        }
        taskModal.classList.add('hidden');
        Swal.fire({ title: 'Success!', text: `Task has been ${id ? 'updated' : 'added'}.`, icon: 'success', background: '#1f2937', color: '#e5e7eb' });
    });

    tasksTableBody.addEventListener('click', async (e) => {
        const button = e.target.closest('.action-btn');
        if (!button) return;
        
        const taskId = button.dataset.id;
        const taskRef = db.collection('projects').doc(currentProjectId).collection('tasks');
        
        if (button.classList.contains('edit-task')) {
            const doc = await taskRef.doc(taskId).get();
            openTaskModal({ id: doc.id, ...doc.data() });
        } else if (button.classList.contains('delete-task')) {
            const result = await Swal.fire({ title: 'Are you sure?', text: `This will delete the task and all its comments.`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Yes, delete it!', background: '#1f2937', color: '#e5e7eb' });
            if (result.isConfirmed) {
                await taskRef.doc(taskId).delete();
                Swal.fire({ title: 'Deleted!', text: 'Task has been deleted.', icon: 'success', background: '#1f2937', color: '#e5e7eb' });
            }
        }
    });

    // --- USER MANAGEMENT ---
    function fetchUsers() {
        db.collection('users').onSnapshot(snapshot => {
            usersTableBody.innerHTML = '';
            if (snapshot.empty) {
                usersTableBody.innerHTML = '<tr><td colspan="4" class="p-4 text-center">No users found.</td></tr>';
                return;
            }
            snapshot.forEach(doc => {
                const user = doc.data();
                const tr = document.createElement('tr');
                const ipAddress = user.deviceInfo?.ipAddress || 'N/A';
                tr.innerHTML = `
                    <td class="p-4">${user.username}</td>
                    <td class="p-4">${user.designation}</td>
                    <td class="p-4">${ipAddress}</td>
                    <td class="p-4">
                        <button class="action-btn delete-user" data-id="${doc.id}" title="Delete User"><i class="fa-solid fa-trash"></i></button>
                    </td>
                `;
                usersTableBody.appendChild(tr);
            });
        });
    }

    usersTableBody.addEventListener('click', async (e) => {
        if (e.target.closest('.delete-user')) {
            const button = e.target.closest('.delete-user');
            const userId = button.dataset.id;
            const result = await Swal.fire({ title: 'Are you sure?', text: `You are about to delete the user "${userId}".`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Yes, delete it!', background: '#1f2937', color: '#e5e7eb' });
            if (result.isConfirmed) {
                await db.collection('users').doc(userId).delete();
                Swal.fire({ title: 'Deleted!', text: 'User has been deleted.', icon: 'success', background: '#1f2937', color: '#e5e7eb' });
            }
        }
    });

    // --- INITIALIZE ADMIN PANEL ---
    fetchProjects();
    fetchUsers();
});