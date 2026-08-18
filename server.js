const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// مفتاح التشفير وكلمة مرور المالك الرئيسية
const JWT_SECRET = 'yne_secret_key_2026_super_secure';
const MASTER_KEY = 'YOUnan_2006'; 

// قاعدة البيانات المؤقتة (يمكن حفظها في ملف JSON أو ربطها بقاعدة بيانات سحابية مستقبلاً)
let db = {
  restaurants: [
    {
      id: 'rest_demo',
      name: 'TEDROS BAR',
      licenseKey: 'LIC-TEDROS-2026',
      status: 'Active',
      expires: '2027-12-31',
      users: [
        { id: 'u_admin', username: 'admin', password: 'YNE@2026', role: 'Admin' }
      ]
    }
  ]
};

// ==========================================
// 1. مسارات برنامج المالك (Master Owner APIs)
// ==========================================

// تسجيل دخول المالك الرئيسي
app.post('/api/owner/login', (req, res) => {
  const { password } = req.body;
  if (password === MASTER_KEY) {
    const token = jwt.sign({ role: 'master_owner' }, JWT_SECRET, { expiresIn: '12h' });
    return res.json({ ok: true, token });
  }
  return res.status(401).json({ error: 'كلمة المرور غير صحيحة' });
});

// جلب قائمة المطاعم والتراخيص
app.get('/api/owner/restaurants', (req, res) => {
  res.json(db.restaurants);
});

// إضافة مطعم جديد وتوليد ترخيص له
app.post('/api/owner/restaurants', (req, res) => {
  const { name, expires, adminUsername, adminPassword } = req.body;
  
  if (!name || !adminUsername || !adminPassword) {
    return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
  }

  const restId = 'rest_' + Date.now();
  const licenseKey = 'LIC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  
  const newRest = {
    id: restId,
    name,
    licenseKey,
    status: 'Active',
    expires: expires || '2026-12-31',
    users: [
      { id: 'u_' + Date.now(), username: adminUsername, password: adminPassword, role: 'Admin' }
    ]
  };

  db.restaurants.push(newRest);
  res.json({ ok: true, restaurant: newRest });
});

// تفعيل أو إيقاف ترخيص مطعم
app.post('/api/owner/toggle-license', (req, res) => {
  const { restaurantId } = req.body;
  const rest = db.restaurants.find(r => r.id === restaurantId);
  if (!rest) return res.status(404).json({ error: 'المطعم غير موجود' });
  
  rest.status = rest.status === 'Active' ? 'Disabled' : 'Active';
  res.json({ ok: true, status: rest.status });
});


// ==========================================
// 2. مسارات تطبيق المشتركين (POS System APIs)
// ==========================================

// فحص الترخيص وتسجيل دخول موظفي المطعم
app.post('/api/pos/login', (req, res) => {
  const { username, password, licenseKey } = req.body;

  if (!licenseKey) {
    return res.status(400).json({ error: 'يرجى أدخال كود الترخيص الخاص بالمطعم' });
  }

  // 1. التحقق من وجود الترخيص
  const rest = db.restaurants.find(r => r.licenseKey === licenseKey);
  if (!rest) {
    return res.status(403).json({ error: 'كود الترخيص غير صحيح أو غير موجود' });
  }

  // 2. التحقق من حالة الترخيص (فعال أم معطل)
  if (rest.status !== 'Active') {
    return res.status(403).json({ error: 'تم إيقاف هذا الترخيص من قبل المالك' });
  }

  // 3. التحقق من صلاحية التاريخ
  const today = new Date().toISOString().slice(0, 10);
  if (rest.expires && rest.expires < today) {
    return res.status(403).json({ error: 'انتهت مدة اشتراك هذا الترخيص، يرجى التجديد' });
  }

  // 4. التحقق من حساب الموظف داخل هذا المطعم
  const user = rest.users.find(u => u.username === username && u.password === password);
  if (!user) {
    return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  }

  // إنشاء رمز الدخول (Token)
  const token = jwt.sign(
    { userId: user.id, restId: rest.id, role: user.role }, 
    JWT_SECRET, 
    { expiresIn: '24h' }
  );

  res.json({
    ok: true,
    token,
    user: { id: user.id, username: user.username, role: user.role },
    restaurant: { id: rest.id, name: rest.name, expires: rest.expires }
  });
});

// تشغيل السيرفر
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`YNE POS Cloud Server is running on port ${PORT}`));
