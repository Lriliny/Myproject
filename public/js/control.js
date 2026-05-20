const fs = require('fs');
const path = require('path');
const { webUtils, ipcRenderer } = require('electron');

let alarmList = JSON.parse(localStorage.getItem('mySchoolAlarms')) || [];
let lastPlayedTime = ""; 

if (!document.getElementById('mainAudio')) {
    const audio = document.createElement('audio');
    audio.id = 'mainAudio';
    audio.style.display = 'none';
    document.body.appendChild(audio);
}

function switchTab(element, sectionId) {
    document.querySelectorAll('.content-section').forEach(el => el.style.display = 'none');
    
    document.getElementById(sectionId).style.display = 'block';

    document.querySelectorAll('.menu-list .menu-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');

    if (sectionId === 'library-section') {
        loadLibraryFiles();
    }
}

async function loadLibraryFiles() {
    const tableBody = document.getElementById('libraryTableBody');
    tableBody.innerHTML = ''; 

    let soundsFolder = path.join(__dirname, '../sounds');

    try {
        const userDataPath = await ipcRenderer.invoke('get-user-data-path');
        const userSounds = path.join(userDataPath, 'sounds');
        if (fs.existsSync(userSounds)) {
            soundsFolder = userSounds; 
        }
    } catch (e) { console.log("Using default path"); }
    if (!fs.existsSync(soundsFolder)) {
        tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">ไม่พบโฟลเดอร์ sounds</td></tr>';
        return;
    }

    fs.readdir(soundsFolder, (err, files) => {
        if (err) {
            console.error("อ่านโฟลเดอร์ไม่สำเร็จ", err);
            return;
        }

        const audioFiles = files.filter(file => file.toLowerCase().endsWith('.mp3') || file.toLowerCase().endsWith('.wav'));

        if (audioFiles.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#b2bec3; padding: 20px;">ยังไม่มีไฟล์เพลง</td></tr>';
            return;
        }

        audioFiles.forEach((file, index) => {
            const fullPath = path.join(soundsFolder, file); 
            
            const row = `
                <tr>
                    <td style="text-align: center;">${index + 1}</td>
                    <td style="font-weight: 500; color: #0984e3;">${file}</td>
                    <td style="text-align: center;">
                        <button class="icon-btn" onclick="playAudio('${fullPath.replace(/\\/g, '\\\\')}', '${file}')" style="color: #0984e3;">
                            <i class='bx bx-play-circle' style="font-size: 24px;"></i>
                        </button>
                    </td>
                    
                </tr>
            `;
            tableBody.insertAdjacentHTML('beforeend', row);
        });
    });
}

function playLibrarySound(path, name) {
    playAudio(path, name);
}

async function renderTableFromData() {
    const tableBody = document.querySelector('.glass-table tbody');
    tableBody.innerHTML = ''; 

    alarmList.sort((a, b) => a.time.localeCompare(b.time));

    let basePath = path.join(__dirname, '../sounds');
    try {
        const userDataPath = await ipcRenderer.invoke('get-user-data-path');
        const userSounds = path.join(userDataPath, 'sounds');
        if (fs.existsSync(userSounds)) basePath = userSounds;
    } catch(e){}

    alarmList.forEach(item => {
        const dayMap = {1:'จ', 2:'อ', 3:'พ', 4:'พฤ', 5:'ศ'};
        const dayNames = item.days.map(d => dayMap[d]);
        const dayString = (item.days.length === 5 && !item.days.includes(0) && !item.days.includes(6)) ? 'จ-ศ' : dayNames.join(', ');

        let fullPath = '';
        if (item.fileName && item.fileName !== '-') {
             fullPath = path.join(basePath, item.fileName).replace(/\\/g, '\\\\');
        }

        const newRow = `
            <tr data-id="${item.id}">
                <td><span class="time-badge">${item.time}</span></td>
                <td>${item.name}</td>
                <td onclick="playAudio('${fullPath}', '${item.name}')" class="clickable-sound">
                    <i class='bx bx-play-circle'></i> ${item.fileName || 'ไม่มีไฟล์'}
                </td>
                <td>${dayString}</td>
                <td>
                    <button class="icon-btn delete" onclick="deleteRow(this, ${item.id})">
                        <i class='bx bxs-trash'></i>
                    </button>
                </td>
            </tr>
        `;
        tableBody.insertAdjacentHTML('beforeend', newRow);
    });
}

renderTableFromData();


function openAddModal() {
    
    let hourOptions = '';
    for (let i = 0; i < 24; i++) {
        let val = i.toString().padStart(2, '0');
        let selected = (val === '08') ? 'selected' : '';
        hourOptions += `<option value="${val}" ${selected}>${val}</option>`;
    }

    let minOptions = '';
    for (let i = 0; i < 60; i++) {
        let val = i.toString().padStart(2, '0');
        minOptions += `<option value="${val}">${val}</option>`;
    }

    Swal.fire({
        width: '500px',
        background: 'transparent',
        customClass: { popup: 'white-glass-popup' },
        showConfirmButton: false,
        html: `
            <div class="close-btn-popup" onclick="Swal.close()">
                <i class='bx bx-x'></i>
            </div>
            
            <div style="text-align: left; margin-bottom: 25px; padding-left: 5px;">
                <h2 style="margin: 0; font-size: 24px; color: #2d3436; font-weight: 600;">
                    <i class='bx bxs-plus-circle' style="color: #0984e3; margin-right: 5px;"></i> เพิ่มรายการใหม่
                </h2>
                <p style="margin: 5px 0 0; color: #b2bec3; font-size: 14px;">เลือกเวลา ชั่วโมง : นาที</p>
            </div>

            <form id="addForm" style="text-align: left;">
                
                <div style="margin-bottom: 20px;">
                    <label class="swal-label">ไฟล์เสียงประกาศ</label>
                    <div class="custom-file-input" style="border: 2px dashed #dfe6e9; border-radius: 12px; padding: 15px; text-align: center;">
                        <input type="file" id="swalFile" accept=".mp3, .wav" onchange="document.getElementById('swalFileName').innerText = this.files[0].name">
                        <label for="swalFile" style="width: 100%; cursor: pointer;">
                            <i class='bx bxs-cloud-upload' style="font-size: 30px; color: #0984e3;"></i>
                            <div id="swalFileName" style="color: #636e72; margin-top: 5px;">คลิกเลือกไฟล์ MP3</div>
                        </label>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 1.4fr 1.5fr; gap: 15px; margin-bottom: 20px;">
                    <div>
                        <label class="swal-label">เวลาที่เล่น</label>
                        
                        <div class="time-picker-wrapper" style="display: flex; align-items: center; gap: 5px;">
                            
                            <select id="swalHour" class="time-select" style="flex:1; padding:12px; border-radius:12px; border:1px solid #dfe6e9; text-align:center; font-size:16px;">
                                ${hourOptions}
                            </select>
                            
                            <span style="font-weight:bold; font-size:18px;">:</span>
                            
                            <select id="swalMinute" class="time-select" style="flex:1; padding:12px; border-radius:12px; border:1px solid #dfe6e9; text-align:center; font-size:16px;">
                                ${minOptions}
                            </select>

                        </div>
                        
                    </div>
                    <div>
                        <label class="swal-label">ชื่อรายการ</label>
                        <input type="text" class="modern-input" id="swalName" placeholder="เช่น เพลงชาติ">
                    </div>
                </div>

                <div style="margin-bottom: 25px;">
                    <label class="swal-label" style="text-align:center; display:block; margin-bottom:10px;">วันที่ต้องการให้เล่น</label>
                    <div class="day-selector">
                        <label class="day-checkbox"><input type="checkbox" value="1" checked><span>จ</span></label>
                        <label class="day-checkbox"><input type="checkbox" value="2" checked><span>อ</span></label>
                        <label class="day-checkbox"><input type="checkbox" value="3" checked><span>พ</span></label>
                        <label class="day-checkbox"><input type="checkbox" value="4" checked><span>พฤ</span></label>
                        <label class="day-checkbox"><input type="checkbox" value="5" checked><span>ศ</span></label>
                    </div>
                </div>

                <button type="button" onclick="saveSchedule()" class="save-btn">
                    บันทึกรายการ
                </button>
            </form>
        `
    });
}

async function saveSchedule() {
    const hour = document.getElementById('swalHour').value;
    const min = document.getElementById('swalMinute').value;
    const time = `${hour}:${min}`; 
    
    const name = document.getElementById('swalName').value;
    const fileInput = document.getElementById('swalFile');

    if (!name) {
        Swal.fire({ 
            icon: 'warning', 
            title: 'ข้อมูลไม่ครบ', 
            text: 'กรุณาระบุชื่อรายการ', 
            customClass: { popup: 'ios-glass-popup' } 
        });
        return;
    }

    const checkboxes = document.querySelectorAll('.day-selector input[type="checkbox"]:checked');
    let selectedDays = [];
    checkboxes.forEach((cb) => selectedDays.push(parseInt(cb.value)));

    const id = Date.now();
    let fileNameSave = '-';

    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        fileNameSave = file.name;

        try {
            const sourcePath = file.path || webUtils.getPathForFile(file);
            if (!sourcePath) throw new Error("ไม่สามารถอ่าน Path ไฟล์ต้นฉบับได้");

            const userDataPath = await ipcRenderer.invoke('get-user-data-path');
            
            const destinationFolder = path.join(userDataPath, 'sounds');
            
            if (!fs.existsSync(destinationFolder)) {
                fs.mkdirSync(destinationFolder, { recursive: true });
            }
            const destinationPath = path.join(destinationFolder, fileNameSave);

            fs.copyFileSync(sourcePath, destinationPath);
            console.log("✅ บันทึกไฟล์สำเร็จที่:", destinationPath);

        } catch (error) {
            console.error("Save Error:", error);
            Swal.fire({ icon: 'error', title: 'ย้ายไฟล์ไม่สำเร็จ', text: error.message });
            return;
        }
    }

    // 5. เตรียมข้อมูล JSON
    const newData = {
        id: id,
        time: time,
        name: name,
        days: selectedDays,
        fileName: fileNameSave
    };

    // 6. บันทึกลง LocalStorage
    alarmList.push(newData);
    localStorage.setItem('mySchoolAlarms', JSON.stringify(alarmList));
    
    // 7. รีเฟรชตารางและปิด Popup
    renderTableFromData();
    Swal.close();
    
    setTimeout(() => {
        Swal.fire({ 
            icon: 'success', 
            title: 'บันทึกสำเร็จ', 
            showConfirmButton: false, 
            timer: 1500, 
            background: 'transparent', 
            customClass: { popup: 'white-glass-popup' } 
        });
    }, 200);
}

// 5. ✅ ฟังก์ชันฟังเสียง (แก้ไขให้รองรับระบบไฟล์ใหม่)
function previewSound(id) {
    const item = alarmList.find(a => a.id === id);
    if (item && item.fileName && item.fileName !== '-') { }
}

// ฟังก์ชันเล่นเสียง
function playAudio(soundPath, name) {
    if (!soundPath) return;
    const audio = document.getElementById('mainAudio');
    audio.src = soundPath; // ใส่ Path เต็มๆ
    audio.play().catch(e => console.log("Audio Play Error: ", e));

    const Toast = Swal.mixin({
        toast: true, position: 'bottom-end', showConfirmButton: false, timer: 5000,
        background: 'rgba(255,255,255,0.9)', color: '#2d3436'
    });
    Toast.fire({ icon: 'music', title: `กำลังเล่น: ${name}` });
}

// 6. ✅ ฟังก์ชันลบรายการ (พร้อมลบไฟล์ออกจากเครื่อง)
function deleteRow(btn, id) {
    Swal.fire({
        title: 'ยืนยันการลบ?', 
        text: "ไฟล์เสียงในโฟลเดอร์จะถูกลบไปด้วย", 
        icon: 'warning',
        showCancelButton: true, 
        confirmButtonColor: '#d63031', 
        cancelButtonColor: '#b2bec3',
        confirmButtonText: 'ลบรายการ', 
        cancelButtonText: 'ยกเลิก',
        background: 'transparent', customClass: { popup: 'white-glass-popup' }
    }).then(async (result) => { // ใส่ async เพราะอาจต้องเรียก ipc
        if (result.isConfirmed) {
            
            let currentList = JSON.parse(localStorage.getItem('mySchoolAlarms')) || [];
            const itemToDelete = currentList.find(item => item.id === id);

            if (itemToDelete && itemToDelete.fileName && itemToDelete.fileName !== '-') {
                const isFileUsedByOthers = currentList.some(otherItem => 
                    otherItem.id !== id && otherItem.fileName === itemToDelete.fileName
                );

                if (isFileUsedByOthers) {
                    console.log(`⚠️ ไม่ลบไฟล์ ${itemToDelete.fileName} เพราะยังมีรายการอื่นใช้งานอยู่`);
                } else {
                    try {
                        // หา Path ที่ถูกต้องเพื่อลบ
                        let deleteFolder = path.join(__dirname, '../sounds');
                        try {
                            const userDataPath = await ipcRenderer.invoke('get-user-data-path');
                            if (fs.existsSync(path.join(userDataPath, 'sounds'))) {
                                deleteFolder = path.join(userDataPath, 'sounds');
                            }
                        } catch(e){}

                        const filePath = path.join(deleteFolder, itemToDelete.fileName);
                        
                        if (fs.existsSync(filePath)) {
                            fs.unlinkSync(filePath);
                            console.log(`✅ ลบไฟล์ขยะเรียบร้อย: ${filePath}`);
                        }
                    } catch (error) {
                        console.error("ลบไฟล์ไม่สำเร็จ:", error);
                    }
                }
            }

            alarmList = currentList.filter(item => item.id !== id);
            localStorage.setItem('mySchoolAlarms', JSON.stringify(alarmList));
            
            renderTableFromData();

            Swal.fire({ 
                icon: 'success', 
                title: 'ลบเรียบร้อย', 
                showConfirmButton: false, 
                timer: 1000,
                customClass: { popup: 'ios-glass-popup' }
            });
        }
    })
}

function confirmLogout() {
    Swal.fire({
        title: 'ออกจากระบบ?',
        text: "กลับสู่หน้าจอหลัก",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'ใช่, ออกจากระบบ',
        cancelButtonText: 'ยกเลิก',
        background: 'transparent',
        customClass: { 
            popup: 'white-glass-popup',
            confirmButton: 'ios-btn-danger',
            cancelButton: 'ios-btn-cancel'
        },
        buttonsStyling: false 
    }).then((result) => {
        if (result.isConfirmed) { 
            window.location.href = '../index.html'; 
        }
    })
}

function previewLogoFile() {
    const fileInput = document.getElementById('logoInput');
    if (fileInput.files.length > 0) {
        document.getElementById('logoFileName').innerText = fileInput.files[0].name;
        const reader = new FileReader();
        reader.onload = function (e) {
            document.getElementById('currentLogoPreview').src = e.target.result;
        }
        reader.readAsDataURL(fileInput.files[0]);
    }
}

function saveSystemSettings() {
    const fileInput = document.getElementById('logoInput');

    if (fileInput.files.length === 0) {
        return; 
    }

    try {
        const file = fileInput.files[0];
        const sourcePath = file.path || webUtils.getPathForFile(file);
        const imagesFolder = path.join(__dirname, '../images');
        const destinationPath = path.join(imagesFolder, 'logo.jpg');

        if (!fs.existsSync(imagesFolder)) {
            fs.mkdirSync(imagesFolder);
        }

        fs.copyFileSync(sourcePath, destinationPath);

        const timestamp = new Date().getTime();
        const newSrc = `../images/logo.jpg?v=${timestamp}`;
        
        const previewImg = document.getElementById('currentLogoPreview');
        if (previewImg) previewImg.src = newSrc;

        const sidebarImg = document.getElementById('sidebarLogo');
        if (sidebarImg) {
            sidebarImg.src = newSrc;
        } else {
            const sidebarImgByClass = document.querySelector('.app-logo');
            if (sidebarImgByClass) sidebarImgByClass.src = newSrc;
        }

        localStorage.setItem('schoolLogoVersion', timestamp);

        Swal.fire({ 
            icon: 'success', 
            title: 'บันทึกเรียบร้อย', 
            text: 'เปลี่ยนตราโรงเรียนสำเร็จ',
            showConfirmButton: false,
            timer: 1500,
            customClass: { popup: 'ios-glass-popup' },
            backdrop: `rgba(0,0,0,0.2)`
        });
        
        fileInput.value = ""; 

    } catch (error) {
        console.error(error);
        Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: error.message });
    }
}

function toggleAutoStart() {
    const isChecked = document.getElementById('autoStartToggle').checked;
    localStorage.setItem('isAutoStart', isChecked);
    ipcRenderer.send('set-auto-start', isChecked);
    
    Swal.fire({ 
        icon: 'success', title: 'บันทึกแล้ว', 
        text: `เปิดพร้อม Windows: ${isChecked ? 'ทำงาน' : 'ปิด'}`, 
        toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 
    });
}


// 1. โหลดค่าเมื่อเปิดหน้า Settings
function loadSystemSettings() {
    // --- 1. Auto Start ---
    const isAutoStart = localStorage.getItem('isAutoStart') === 'true';
    if(document.getElementById('autoStartToggle')) {
        document.getElementById('autoStartToggle').checked = isAutoStart;
    }

    // --- 2. Auto Shutdown ---
    const isShutdown = localStorage.getItem('isAutoShutdown') === 'true';
    const time = localStorage.getItem('shutdownTime') || '16:30';

    // อ้างอิง Element ตาม HTML ใหม่ของคุณ
    const toggle = document.getElementById('autoShutdownToggle'); 
    const wrapper = document.getElementById('shutdownTimeWrapper');
    const timeText = document.getElementById('showShutdownTime');

    // คืนค่ากลับไปที่หน้าจอ
    if (toggle) {
        toggle.checked = isShutdown;
        
        if (wrapper) {
            // ถ้าเปิดอยู่ ให้โชว์กล่องเวลา
            wrapper.style.display = isShutdown ? 'flex' : 'none';
        }
        
        // คืนค่าตัวเลขเวลา
        if (timeText) timeText.innerText = time;
    }
}

// 2. ฟังก์ชันกดสวิตช์เปิด/ปิด (แก้ไขให้ตรงกับ onchange ของคุณ)
function toggleAutoShutdown() {
    const toggle = document.getElementById('autoShutdownToggle');
    const wrapper = document.getElementById('shutdownTimeWrapper');
    
    const isChecked = toggle.checked;

    // บันทึกสถานะ
    localStorage.setItem('isAutoShutdown', isChecked);

    // แสดง/ซ่อน กล่องเวลา
    if (wrapper) {
        if (isChecked) {
            wrapper.style.display = 'flex'; // หรือ 'block' แล้วแต่ CSS
            // อนิเมชั่นเล็กน้อย
            wrapper.style.opacity = 0;
            setTimeout(() => {
                wrapper.style.transition = 'opacity 0.3s ease';
                wrapper.style.opacity = 1;
            }, 10);
        } else {
            wrapper.style.display = 'none';
        }
    }
}

// 3. 🔥 ฟังก์ชันเปิด Popup (ตัวสำคัญที่ทำให้ปุ่มกดติด)
function openShutdownSettings() {
    const currentShutdownTime = localStorage.getItem('shutdownTime') || '16:30';
    const [savedHour, savedMin] = currentShutdownTime.split(':');

    // สร้างตัวเลือก ชั่วโมง (00 - 23)
    let hourOptions = '';
    for (let i = 0; i < 24; i++) {
        let val = i.toString().padStart(2, '0');
        let selected = (val === savedHour) ? 'selected' : '';
        hourOptions += `<option value="${val}" ${selected}>${val}</option>`;
    }

    // สร้างตัวเลือก นาที (00 - 59)
    let minOptions = '';
    for (let i = 0; i < 60; i++) {
        let val = i.toString().padStart(2, '0');
        let selected = (val === savedMin) ? 'selected' : '';
        minOptions += `<option value="${val}" ${selected}>${val}</option>`;
    }

    Swal.fire({
        title: 'ตั้งเวลาปิดเครื่อง',
        width: '400px',
        customClass: { popup: 'white-glass-popup' },
        showConfirmButton: false,
        html: `
            <div style="padding: 10px;">
                <div style="margin-bottom: 20px; color: #636e72;">
                    ระบุเวลาที่ต้องการปิดเครื่อง
                </div>

                <div class="time-picker-wrapper" style="display: flex; align-items: center; gap: 5px; margin-bottom: 30px;">
                    <select id="shutdownHour" class="time-select" style="flex:1; padding:10px; font-size:20px; text-align:center; border-radius:8px; border:1px solid #dfe6e9;">
                        ${hourOptions}
                    </select>
                    <span style="font-weight:bold; font-size:20px;">:</span>
                    <select id="shutdownMinute" class="time-select" style="flex:1; padding:10px; font-size:20px; text-align:center; border-radius:8px; border:1px solid #dfe6e9;">
                        ${minOptions}
                    </select>
                </div>
                
                <button onclick="saveNewShutdownSettings()" class="save-btn" style="width: 100%; padding: 10px; background: #2d3436; color: white; border: none; border-radius: 8px; cursor: pointer;">
                    บันทึกเวลา
                </button>
            </div>
        `
    });
}

// 4. ฟังก์ชันบันทึกค่าจาก Popup
function saveNewShutdownSettings() {
    const hour = document.getElementById('shutdownHour').value;
    const min = document.getElementById('shutdownMinute').value;
    const time = `${hour}:${min}`;

    // บันทึกลงเครื่อง
    localStorage.setItem('shutdownTime', time);

    // อัปเดตตัวเลขที่หน้าจอทันที
    const timeText = document.getElementById('showShutdownTime');
    if (timeText) timeText.innerText = time;

    Swal.fire({
        icon: 'success', 
        title: 'บันทึกสำเร็จ',
        text: `ตั้งเวลาปิดเครื่องเป็น ${time} น.`,
        timer: 1500, 
        showConfirmButton: false, 
        customClass: { popup: 'white-glass-popup' }
    });
}

loadSystemSettings();


function saveSystemPassword() {
    const newPass = document.getElementById('newPassword').value;
    const confirmPass = document.getElementById('confirmPassword').value;

    if (!newPass || !confirmPass) {
        Swal.fire({
            icon: 'warning',
            title: 'ข้อมูลไม่ครบ',
            text: 'กรุณากรอกรหัสผ่านใหม่ให้ครบทั้ง 2 ช่อง',
            confirmButtonColor: '#007AFF',
            customClass: { popup: 'ios-glass-popup' }
        });
        return;
    }

    if (newPass !== confirmPass) {
        Swal.fire({
            icon: 'error',
            title: 'รหัสผ่านไม่ตรงกัน',
            text: 'กรุณากรอกยืนยันรหัสผ่านอีกครั้ง',
            confirmButtonColor: '#FF3B30',
            customClass: { popup: 'ios-glass-popup' }
        });
        return;
    }

    localStorage.setItem('adminPassword', newPass);

    Swal.fire({
        icon: 'success',
        title: 'เปลี่ยนรหัสสำเร็จ',
        text: 'กรุณาใช้รหัสผ่านใหม่ในการเข้าสู่ระบบครั้งถัดไป',
        showConfirmButton: false,
        timer: 1500,
        customClass: { popup: 'ios-glass-popup' }
    });

    document.getElementById('newPassword').value = '';
    document.getElementById('confirmPassword').value = '';
}