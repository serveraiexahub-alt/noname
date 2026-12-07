# NONAME — Lua Obfuscator

Lua obfuscator แบบ static site ที่ทำงานในเบราว์เซอร์ทั้งหมด ไม่มีเซิร์ฟเวอร์ ไม่มีล็อกอิน และไม่มีโฆษณา โฮสต์ได้ฟรีบน GitHub Pages ขณะที่บริการยังเปิดให้ใช้ฟรี

## ความสามารถ

- เข้ารหัส string ทั้งหมดเป็น byte pool พร้อมตัวถอดรหัสที่สร้างใหม่ทุกครั้ง
- เปลี่ยนชื่อตัวแปร / ฟังก์ชัน / พารามิเตอร์ ตาม scope จริง
- ใส่ junk code ที่ไม่ทำงาน
- Minify โค้ด (หรือปิดเพื่อคงรูปแบบเดิม)
- รองรับ Lua 5.1–5.4 และ Luau เบื้องต้น (type annotation, `continue`, compound assignment)
- ตรวจพบ Luau if-expression และ string interpolation แล้วข้ามการ rename เพื่อความถูกต้อง
- ทำงานแบบ offline หลังโหลดครั้งแรก (service worker)
- ติดตั้งเป็น PWA เปิดแบบเต็มจอไม่มี UI เบราว์เซอร์

## ความเป็นส่วนตัว

โค้ดทั้งหมดถูกประมวลผลในเครื่องผู้ใช้ด้วย JavaScript ไม่มีการอัปโหลดไปที่ใด
source และผลลัพธ์อยู่ในหน่วยความจำของแท็บที่เปิดเท่านั้น ไม่บันทึกลง localStorage และหายเมื่อปิดหรือรีโหลดหน้า
ตัวเลือกการ obfuscate 4 ค่าเก็บใน localStorage ขนาดเล็ก ไม่มีโค้ดผู้ใช้รวมอยู่ด้วย
ไฟล์เว็บและฟอนต์รวมประมาณ 360 KB และ service worker เก็บไฟล์เหล่านี้ไว้เพื่อใช้ออฟไลน์

## ใช้งาน

เปิดผ่าน HTTPS หรือติดตั้งเป็นแอปจากเบราว์เซอร์ การติดตั้ง PWA จะซ่อนแถบและปุ่มของเบราว์เซอร์ แต่การติดตั้งขึ้นกับเบราว์เซอร์และระบบปฏิบัติการ
คีย์ลัด: `Ctrl / Cmd + Enter` เพื่อ obfuscate

## โครงสร้าง

```
index.html            หน้าจอหลัก
style.css             ธีมขาวดำ + responsive
app.js                UI, editor, syntax highlight, worker-less pipeline
obf.js                engine: tokenizer + rename + string pool + minify
sw.js                 offline cache
manifest.webmanifest  PWA manifest
fonts/                Chakra Petch + JetBrains Mono (bundled)
icons/                ไอคอนแอปและ favicon
```

ไม่ต้อง build ไม่มี dependency ภายนอก

## เผยแพร่ด้วย GitHub Pages

Workflow ใน `.github/workflows/pages.yml` เผยแพร่ไฟล์ static เมื่อ push ไปยัง `main` หรือสั่ง deploy เองจากแท็บ Actions โดยส่งขึ้นเฉพาะไฟล์ที่จำเป็นต่อหน้าเว็บ

ที่อยู่เว็บจะเป็น `https://<ชื่อบัญชี>.github.io/<ชื่อ-repository>/` โดย GitHub Pages ให้โฮสต์ static site ฟรีสำหรับ repository สาธารณะตามเงื่อนไขของ GitHub การให้บริการฟรีตลอดไปหรือ uptime แบบถาวรรับประกันไม่ได้

## ทดสอบ engine

ต้องมี Lua 5.1+ และ Node.js:

```bash
node test/run.js
luac -p test/out.lua
lua test/sample.lua
lua test/out.lua
```

## License

MIT
