
const { ipcRenderer } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');

let lastPlayedTime = "";

function updateTime() {
    const now = new Date();
    
    const timeString = now.toLocaleTimeString('th-TH', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit' 
    });
    
    const dateString = now.toLocaleDateString('th-TH', {
        weekday: 'long', 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric'
    });

    if(document.getElementById('clock')) document.getElementById('clock').innerText = timeString;
    if(document.getElementById('date-display')) document.getElementById('date-display').innerText = dateString;
}

updateTime();
setInterval(updateTime, 1000);


function showLoginPopup() {
    Swal.fire({
        width: '400px',
        padding: '0',
        background: 'transparent',
        customClass: { popup: 'white-glass-popup' },
        showConfirmButton: false,
        heightAuto: false,
        html: `
            <div style="padding: 40px 30px;">
                <div class="login-icon-circle">
                    <i class='bx bxs-user' style="font-size: 24px;"></i>
                </div>
                <div class="login-title-text">Admin Login</div>
                <div class="modern-input-group">
                    <input type="password" id="password" class="modern-input" placeholder="รหัสผ่าน">
                </div>
                <button onclick="Swal.clickConfirm()" class="modern-login-btn">เข้าสู่ระบบ</button>
            </div>
        `,
        preConfirm: () => {
            const password = Swal.getPopup().querySelector('#password').value
            if (!password) { Swal.showValidationMessage('กรุณากรอกรหัสผ่าน') }
            return { password: password }
        }
    }).then((result) => {
        if (result.isConfirmed) {
            const pass = result.value.password;
            const currentPassword = localStorage.getItem('adminPassword') || '1234';

            if (pass === currentPassword) {
                Swal.fire({
                    icon: 'success', title: 'ยินดีต้อนรับ', 
                    text: 'กำลังเข้าสู่ระบบ...',
                    background: 'transparent',
                    customClass: { popup: 'white-glass-popup' },
                    showConfirmButton: false, timer: 1000
                }).then(() => {
                    window.location.href = 'pages/control.html'; 
                });
            } else {
                Swal.fire({
                    icon: 'error', title: 'รหัสผ่านผิด', 
                    background: 'transparent',
                    customClass: { popup: 'white-glass-popup' },
                    confirmButtonColor: '#333', confirmButtonText: 'ลองใหม่'
                }).then(() => { showLoginPopup(); });
            }
        }
    })
}

let alarmList = JSON.parse(localStorage.getItem('mySchoolAlarms')) || [];

window.addEventListener('storage', (e) => {
    if (e.key === 'mySchoolAlarms') {
        alarmList = JSON.parse(e.newValue) || [];
        console.log('🔄 อัปเดตข้อมูลตารางเสียงล่าสุดแล้ว');
    }
});

setInterval(async () => {
    const now = new Date();
    const currentH = now.getHours().toString().padStart(2, '0');
    const currentM = now.getMinutes().toString().padStart(2, '0');
    const currentS = now.getSeconds(); 
    
    const currentTime = `${currentH}:${currentM}`;
    const currentDay = now.getDay(); 

    if (currentTime === lastPlayedTime) return;

    const isAutoShutdown = localStorage.getItem('isAutoShutdown') === 'true';
    if (isAutoShutdown && currentTime === localStorage.getItem('shutdownTime') && lastPlayedTime !== 'SHUTDOWN_PENDING') {
        return; 
    }

    for (const alarm of alarmList) {
        if (alarm.time === currentTime && alarm.days.includes(currentDay)) {
            
            if (currentS <= 2) {
                
                console.log(`🎵 ถึงเวลาเป๊ะ: ${currentTime}:${currentS} | เล่น: ${alarm.name}`);
                lastPlayedTime = currentTime; 

                if (alarm.fileName && alarm.fileName !== '-') {
                    try {
                        let basePath;
                        try { basePath = await ipcRenderer.invoke('get-user-data-path'); } 
                        catch (e) { basePath = path.join(__dirname, '../'); }
                        
                        const fullSoundPath = path.join(basePath, 'sounds', alarm.fileName);
                        
                        if (fs.existsSync(fullSoundPath)) {
                            playAudio(fullSoundPath);
                            Swal.fire({
                                toast: true, position: 'top-end', icon: 'music',
                                title: `กำลังเล่น: ${alarm.name}`,
                                showConfirmButton: false, timer: 5000,
                                background: 'rgba(255, 255, 255, 0.95)',
                                customClass: { popup: 'ios-glass-popup' }
                            });
                        }
                    } catch (error) { console.error(error); }
                }

            } else {
                if (lastPlayedTime !== currentTime) {
                    console.log(`⚠️ เลยเวลาเล่นแล้ว (${currentTime}:${currentS}) - ข้ามไป`);
                    lastPlayedTime = currentTime; 
                }
            }
        }
    }
}, 1000);

function playAudio(filePath) {
    const audio = document.getElementById('mainAudio');
    if (audio) {
        audio.src = filePath;
        audio.play().catch(e => {
            console.error("Autoplay Blocked:", e);
            
        });
    } else {
        console.error("⚠️ ไม่พบ tag <audio id='mainAudio'> ในหน้า HTML");
    }
}


setInterval(() => {
    const isAutoShutdown = localStorage.getItem('isAutoShutdown') === 'true';
    if (!isAutoShutdown) return;

    const now = new Date();
    const currentH = now.getHours().toString().padStart(2, '0');
    const currentM = now.getMinutes().toString().padStart(2, '0');
    const currentTime = `${currentH}:${currentM}`;
    
    const shutdownTime = localStorage.getItem('shutdownTime');

    if (currentTime === shutdownTime && now.getSeconds() === 0 && lastPlayedTime !== 'SHUTDOWN_PENDING') {
        
        lastPlayedTime = 'SHUTDOWN_PENDING'; 
        console.log("⚠️ เริ่มกระบวนการปิดเครื่อง...");

        let timerInterval;
        
        Swal.fire({
            width: '420px',
            padding: '0',
            background: 'transparent', 
            showConfirmButton: false,  
            showCancelButton: false,   
            allowOutsideClick: false,
            timer: 45000, // ตั้งเวลา 45 วินาที
            
            html: `
                <div class="shutdown-card">
                    
                    <div class="moon-container">
                        <i class='bx bxs-moon moon-icon'></i>
                        <div class="stars">
                            <span>.</span><span>.</span><span>.</span>
                        </div>
                    </div>

                    <h2 class="shutdown-title">Good Night</h2>
                    <p class="shutdown-desc">ระบบจะปิดเครื่องอัตโนมัติใน</p>

                    <div class="countdown-wrapper">
                        <span id="shutdown-timer">60</span>
                        <span class="unit">วินาที</span>
                    </div>

                    <div class="button-group">
                        <button onclick="Swal.clickCancel()" class="btn-cancel">
                            ยังใช้งานอยู่
                        </button>
                        <button onclick="Swal.clickConfirm()" class="btn-confirm">
                            <i class='bx bxs-power-off'></i> ปิดทันที
                        </button>
                    </div>
                </div>

                <style>
                    /* กล่องหลักสไตล์กระจก */
                    .shutdown-card {
                        background: rgba(255, 255, 255, 0.95);
                        backdrop-filter: blur(10px);
                        border-radius: 25px;
                        padding: 30px 20px;
                        box-shadow: 0 15px 40px rgba(0,0,0,0.2);
                        text-align: center;
                        font-family: 'Kanit', sans-serif;
                        overflow: hidden;
                        position: relative;
                    }

                    /* ไอคอนดวงจันทร์ */
                    .moon-container {
                        position: relative;
                        height: 80px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        margin-bottom: 10px;
                    }
                    .moon-icon {
                        font-size: 60px;
                        color: #f1c40f; /* สีเหลืองทอง */
                        filter: drop-shadow(0 0 15px rgba(241, 196, 15, 0.6));
                        animation: floatMoon 3s ease-in-out infinite;
                    }

                    /* ชื่อหัวข้อ */
                    .shutdown-title {
                        margin: 0;
                        font-size: 28px;
                        font-weight: 700;
                        color: #2d3436;
                    }
                    .shutdown-desc {
                        margin: 5px 0 20px;
                        font-size: 16px;
                        color: #b2bec3;
                    }

                    /* ตัวเลขเวลานับถอยหลัง */
                    .countdown-wrapper {
                        margin-bottom: 30px;
                        position: relative;
                        display: inline-block;
                    }
                    #shutdown-timer {
                        font-size: 72px;
                        font-weight: 800;
                        background: -webkit-linear-gradient(#ff7675, #d63031);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        line-height: 1;
                    }
                    .unit {
                        font-size: 16px;
                        color: #636e72;
                        font-weight: 500;
                        display: block;
                        margin-top: -5px;
                    }

                    /* กลุ่มปุ่มกด */
                    .button-group {
                        display: flex;
                        gap: 15px;
                        justify-content: center;
                    }
                    
                    /* ปุ่มยกเลิก */
                    .btn-cancel {
                        flex: 1;
                        padding: 12px;
                        border: none;
                        border-radius: 12px;
                        background: #f1f2f6;
                        color: #636e72;
                        font-size: 16px;
                        font-family: 'Kanit', sans-serif;
                        cursor: pointer;
                        transition: all 0.2s;
                    }
                    .btn-cancel:hover {
                        background: #dfe6e9;
                        transform: translateY(-2px);
                    }

                    /* ปุ่มปิดเครื่อง (สีแดงไล่เฉด) */
                    .btn-confirm {
                        flex: 1.2;
                        padding: 12px;
                        border: none;
                        border-radius: 12px;
                        background: linear-gradient(135deg, #ff7675, #d63031);
                        color: white;
                        font-size: 16px;
                        font-weight: 600;
                        font-family: 'Kanit', sans-serif;
                        cursor: pointer;
                        box-shadow: 0 4px 15px rgba(214, 48, 49, 0.4);
                        transition: all 0.2s;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                    }
                    .btn-confirm:hover {
                        transform: translateY(-2px);
                        box-shadow: 0 8px 20px rgba(214, 48, 49, 0.6);
                    }

                    /* Animation ลอยไปมา */
                    @keyframes floatMoon {
                        0% { transform: translateY(0px) rotate(0deg); }
                        50% { transform: translateY(-10px) rotate(5deg); }
                        100% { transform: translateY(0px) rotate(0deg); }
                    }
                </style>
            `,
            
            didOpen: () => {
                const b = Swal.getHtmlContainer().querySelector('#shutdown-timer');
                timerInterval = setInterval(() => {
                    if (Swal.getTimerLeft()) {
                        const secondsLeft = Math.ceil(Swal.getTimerLeft() / 1000);
                        b.textContent = secondsLeft;
                    }
                }, 100);
            },
            willClose: () => {
                clearInterval(timerInterval);
            }
        }).then((result) => {
            if (result.dismiss === Swal.DismissReason.cancel || result.dismiss === Swal.DismissReason.backdrop) {
                console.log("❌ ยกเลิกการปิดเครื่อง");
                setTimeout(() => { lastPlayedTime = ""; }, 61000); 
            } else {
                console.log("✅ สั่งปิดเครื่อง...");
                const { exec } = require('child_process');
                exec('shutdown /s /f /t 0', (err) => { if (err) console.error(err); });
            }
        });
    }
}, 1000);