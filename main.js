const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs'); 

let win;
let tray = null;
let isQuitting = false;

function createWindow() {
    win = new BrowserWindow({
        width: 1050,
        height: 720,
        show: false,
        backgroundColor: '#f0f2f5',
        icon: path.join(__dirname, 'public/images/logo.png'),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            webSecurity: false
        }
    });

    win.removeMenu();
    win.loadFile('public/index.html');

    win.once('ready-to-show', () => {
        win.show();
    });

    win.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            win.hide();
            return false;
        }
    });
}

// =======================================================
// 👇 โซนรับคำสั่งจากหน้าจอ (IPC Handlers)
// =======================================================

// 1. ตั้งค่า Auto Start
ipcMain.on('set-auto-start', (event, isEnabled) => {
    app.setLoginItemSettings({
        openAtLogin: isEnabled,
        path: app.getPath('exe'),
        args: ['--process-start-args']
    });
    console.log(`Auto Start set to: ${isEnabled}`);
});

//ส่ง Path มาตรฐาน (AppData) ไปให้หน้าจอใช้งาน
ipcMain.handle('get-user-data-path', () => {
    return app.getPath('userData'); 
});

// 2. 🔥 ลบรายการ + ล้างไฟล์ขยะ (ส่วนที่เพิ่มใหม่)
ipcMain.handle('delete-schedule', async (event, id) => {
    try {
        const dataPath = path.join(__dirname, 'data/schedule.json');
       
        if (!fs.existsSync(dataPath)) return { success: false, error: 'File not found' };
        let schedules = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
        const newSchedules = schedules.filter(s => s.id !== id);

        fs.writeFileSync(dataPath, JSON.stringify(newSchedules, null, 2));

        cleanupUnusedFiles(); 

        return { success: true };
    } catch (error) {
        console.error("Delete Error:", error);
        return { success: false, error: error.message };
    }
});

// =======================================================

app.whenReady().then(() => {
    createWindow();

    try {
        const iconPath = path.join(__dirname, 'public/images/logo.png');
        
        tray = new Tray(iconPath);
        tray.setToolTip('MNT School Alarm');

        const contextMenu = Menu.buildFromTemplate([
            { label: 'แสดงหน้าต่างโปรแกรม', click: () => win.show() },
            { type: 'separator' },
            { label: 'ออกจากระบบ (ปิดจริง)', click: () => {
                isQuitting = true;
                app.quit();
            }}
        ]);

        tray.setContextMenu(contextMenu);
        tray.on('double-click', () => win.show());

    } catch (error) {
        console.log("Tray Icon Error: ", error);
        tray = new Tray(path.join(__dirname, 'public/images/logo.png')); 
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });

    cleanupUnusedFiles();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// --- ฟังก์ชันล้างไฟล์ขยะ (Auto Delete Unused Files) ---
function cleanupUnusedFiles() {
    try {
        const userDataPath = app.getPath('userData');
        const dataPath = path.join(userDataPath, 'schedule.json'); // ย้าย DB มาที่นี่ด้วย
        const uploadPath = path.join(userDataPath, 'sounds');

        if (!fs.existsSync(uploadPath)) return;

        let activeFiles = [];
        if (fs.existsSync(dataPath)) {
            const rawData = fs.readFileSync(dataPath);
            const schedules = JSON.parse(rawData);
            activeFiles = schedules.map(s => s.file); 
        }

        const filesOnDisk = fs.readdirSync(uploadPath);

        filesOnDisk.forEach(file => {
            if (!activeFiles.includes(file) && file !== '.gitkeep') {
                const filePath = path.join(uploadPath, file);
                fs.unlinkSync(filePath);
                console.log(`[Auto Clean] ลบไฟล์ขยะ: ${file}`);
            }
        });

    } catch (error) {
        console.error("Cleanup Error:", error);
    }
}