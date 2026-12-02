'use strict';
/* BOMBANANA fan replica – languages (SPEC I18N1–I18N4, v9). English is the source text everywhere; this file translates what is on
   screen into Bahasa Indonesia (id) or Simplified Chinese (zh) without touching the game code: a MutationObserver rewrites every
   text node / placeholder / title whose text is in the dictionary (exact match first, then a few patterns for numbered and listed
   strings). The original English is kept per node, so switching back (or to another language) is instant.
   Picked in Settings → 🌐 Language, saved in localStorage 'bnr_settings'.lang, default English. Canvas text on module faces
   (ENTER, notes, digits) is not translated: those are the labels on the bomb itself. Translations are ours (fan work). */
(function(){
const D={
/* ---------- title, menu, lobby ---------- */
'PLAY':['MAIN','开始'],'JOIN':['GABUNG','加入'],'SOLO TEST':['UJI SOLO','单人测试'],'HOW TO PLAY':['CARA MAIN','玩法'],'NAME':['NAMA','名字'],'CODE':['KODE','房间码'],
'Unofficial fan replica, original code & art. Not affiliated with the original developer.':['Replika buatan fans, tidak resmi. Kode & gambar asli buatan kami. Tidak terkait dengan pengembang aslinya.','非官方粉丝复刻版，代码与美术均为原创，与原开发商无关。'],
'Unofficial fan-made replica inspired by':['Replika buatan fans (tidak resmi), terinspirasi dari','非官方粉丝复刻，灵感来自'],
'(Lefto Studio). Original code & art, not affiliated.':['(Lefto Studio). Kode & gambar asli, tidak terkait.','（Lefto Studio）。原创代码与美术，与其无关。'],
'fan replica · 3 monkeys · 1 bomb · 0 brain cells':['replika fans · 3 monyet · 1 bom · 0 sel otak','粉丝复刻 · 3只猴子 · 1颗炸弹 · 0个脑细胞'],
'🌐 Public rooms':['🌐 Room publik','🌐 公开房间'],'⚡ Quick join':['⚡ Gabung cepat','⚡ 快速加入'],'List my room in Public rooms':['Tampilkan room-ku di Room publik','在公开房间中列出我的房间'],'🔎 Looking for public rooms…':['🔎 Mencari room publik…','🔎 正在寻找公开房间…'],'No public rooms right now.':['Belum ada room publik.','现在没有公开房间。'],'No open public room right now. Create one and tick "List my room"!':['Belum ada room publik yang terbuka. Buat room dan centang "Tampilkan room-ku"!','现在没有空位的公开房间。创建一个并勾选“列出我的房间”！'],'full':['penuh','已满'],'playing':['sedang main','游戏中'],'👑 The host left – you are the new host.':['👑 Host keluar – sekarang kamu host-nya.','👑 房主离开了——你现在是新房主。'],
'Your name':['Namamu','你的名字'],'🏠 Create room':['🏠 Buat room','🏠 创建房间'],'🚪 Join':['🚪 Gabung','🚪 加入'],
'🧪 Solo test':['🧪 Uji solo','🧪 单人测试'],'🧪 Solo test (switch between all 3 views)':['🧪 Uji solo (ganti antara 3 tampilan)','🧪 单人测试（可切换3个视角）'],
'❓ How to play':['❓ Cara main','❓ 玩法'],'⚙️ Settings':['⚙️ Pengaturan','⚙️ 设置'],'⬅️ Leave':['⬅️ Keluar','⬅️ 离开'],
'💣 START':['💣 MULAI','💣 开始'],'START':['MULAI','开始'],'INVITE':['UNDANG','邀请'],'READY':['SIAP','准备'],'tap to take':['ketuk untuk ambil','点击选择'],
'🗺️ Campaign':['🗺️ Kampanye','🗺️ 战役'],'♾️ Endless':['♾️ Tanpa akhir','♾️ 无尽模式'],'🛠️ Custom':['🛠️ Kustom','🛠️ 自定义'],'Custom bomb':['Bom kustom','自定义炸弹'],
'Modules':['Modul','模块'],'Timer (sec)':['Waktu (detik)','计时（秒）'],'Strikes until 💥':['Salah sampai 💥','几次失误后💥'],
'⏩ Strikes speed up timer':['⏩ Salah mempercepat waktu','⏩ 失误会加快计时'],'🌑 Power outage':['🌑 Mati listrik','🌑 停电'],
'🚨 Siren (fan extra)':['🚨 Sirene (tambahan fans)','🚨 警报（粉丝新增）'],'💨 Smoke (fan extra)':['💨 Asap (tambahan fans)','💨 烟雾（粉丝新增）'],
'🔀 Role Swap (everyone\'s role changes once, mid-bomb)':['🔀 Tukar Peran (peran semua orang berganti sekali, di tengah bom)','🔀 角色互换（拆弹中途每人换一次角色）'],
'Waves of random bombs, each one bigger. Chaos modules from wave 3, power outages from wave 4. Best:':['Gelombang bom acak, makin lama makin besar. Modul kacau mulai gelombang 3, mati listrik mulai gelombang 4. Rekor:','一波接一波的随机炸弹，一个比一个大。第3波起有混乱模块，第4波起会停电。最佳：'],
'waves.':['gelombang.','波。'],
'You play all three monkeys and can switch view any time during the game.':['Kamu memainkan ketiga monyet dan bisa ganti tampilan kapan saja selama game.','你一人扮演三只猴子，游戏中随时可以切换视角。'],
'View as:':['Lihat sebagai:','视角：'],
/* ---------- roles + HUD ---------- */
'🙈 Blind':['🙈 Buta','🙈 盲猴'],'🙉 Deaf':['🙉 Tuli','🙉 聋猴'],'🙊 Mute':['🙊 Bisu','🙊 哑猴'],
'Blind':['Buta','盲猴'],'Deaf':['Tuli','聋猴'],'Mute':['Bisu','哑猴'],
'🙈 you':['🙈 kamu','🙈 你'],'🙉 you':['🙉 kamu','🙉 你'],'🙊 you':['🙊 kamu','🙊 你'],'🙈 (you)':['🙈 (kamu)','🙈（你）'],'🙉 (you)':['🙉 (kamu)','🙉（你）'],'🙊 (you)':['🙊 (kamu)','🙊（你）'],
'🖐️ Gesture':['🖐️ Gestur','🖐️ 手势'],'✋ Feel':['✋ Raba','✋ 触摸'],'2D (light)':['2D (ringan)','2D（轻量）'],'⟲ flip':['⟲ balik','⟲ 翻转'],'🔍 all':['🔍 semua','🔍 全部'],
'🎥 seat':['🎥 kursi','🎥 座位'],'🐒 your seat · 🎥 = see yourself':['🐒 kursimu · 🎥 = lihat dirimu','🐒 你的座位 · 🎥 = 看到自己'],
'Chat is empty.':['Chat masih kosong.','聊天为空。'],'Gestures show up here':['Gestur muncul di sini','手势会显示在这里'],
'Say something…':['Ketik sesuatu…','说点什么…'],'Say something… (the others sound muffled to you)':['Ketik sesuatu… (yang lain terdengar teredam)','说点什么…（其他人的声音对你来说是模糊的）'],'you':['kamu','你'],'Voice':['Suara','语音'],'Voice: you can only listen':['Suara: kamu cuma bisa mendengar','语音：你只能听'],
'Mic off – tap to talk':['Mic mati – ketuk untuk bicara','麦克风关闭 – 点击说话'],'Monyet':['Monyet','猴子'],
'Back to the whole bomb':['Kembali ke seluruh bom','回到整颗炸弹'],'Turn the bomb around':['Putar bomnya','转动炸弹'],'Look around (drag)':['Lihat sekeliling (seret)','环顾四周（拖动）'],
'Seat view / orbit view (see your own monkey)':['Tampilan kursi / orbit (lihat monyetmu sendiri)','座位视角 / 环绕视角（看到自己的猴子）'],
'drag van = look · drag case = turn · tap module = lean in':['seret van = lihat · seret koper = putar · ketuk modul = mendekat','拖动车厢 = 环顾 · 拖动箱子 = 旋转 · 点击模块 = 凑近看'],
'BOMB':['BOM','炸弹'],'NANA':['NANA','NANA'],'EMOTE':['EMOTE','表情'],'INTERACT':['INTERAKSI','互动'],'ZOOM':['ZOOM','缩放'],
'🙉 You talk to 🙈 and 🙊. You hear everything muffled – no words.':['🙉 Kamu bicara ke 🙈 dan 🙊. Semua suara terdengar teredam – tanpa kata-kata.','🙉 你可以对🙈和🙊说话。你听到的一切都是闷响 – 听不清字。'],
'You can type. The others only sound muffled to you – no words.':['Kamu bisa mengetik. Suara yang lain teredam – tanpa kata-kata.','你可以打字。其他人的声音对你来说只是闷响 – 听不清字。'],
'🤐 You can\'t talk. Use gestures!':['🤐 Kamu tidak bisa bicara. Pakai gestur!','🤐 你不能说话。用手势！'],
'🔈 tap to hear':['🔈 ketuk untuk dengar','🔈 点击收听'],
'DEFUSED!':['BERHASIL DIJINAKKAN!','拆除成功！'],'KABOOM!':['DUARR!','轰！'],'REPORT':['LAPORAN','报告'],'LEVEL':['LEVEL','关卡'],'TIME':['WAKTU','时间'],'MISTAKE':['SALAH','失误'],
'Return to lobby':['Kembali ke lobi','返回大厅'],'Next level':['Level berikutnya','下一关'],
'📡 Reconnected!':['📡 Tersambung lagi!','📡 已重新连接！'],'Link copied':['Link disalin','链接已复制'],'Invite link copied':['Link undangan disalin','邀请链接已复制'],
'Only the host changes the mode':['Hanya host yang bisa ganti mode','只有房主能更改模式'],'🍌 Something squishy hit you!':['🍌 Ada yang lembek mengenaimu!','🍌 有个软乎乎的东西砸中了你！'],
'🖐️ Something slapped you!':['🖐️ Ada yang menamparmu!','🖐️ 有东西扇了你一巴掌！'],'🌑 POWER OUTAGE!':['🌑 MATI LISTRIK!','🌑 停电了！'],'💨 SMOKE!':['💨 ASAP!','💨 烟雾！'],'🚨 Too loud!':['🚨 Terlalu berisik!','🚨 太吵了！'],
/* ---------- settings ---------- */
'SETTINGS':['PENGATURAN','设置'],'🔊 Master':['🔊 Utama','🔊 总音量'],'🎙 Voice chat':['🎙 Obrolan suara','🎙 语音聊天'],'💥 Effects':['💥 Efek','💥 音效'],'🎵 Music':['🎵 Musik','🎵 音乐'],
'🖱 Look speed':['🖱 Kecepatan lihat','🖱 视角速度'],'Graphics:':['Grafis:','画面：'],'Key hints':['Petunjuk tombol','按键提示'],'Classic HUD (flat panels instead of the in-world HUD)':['HUD klasik (panel datar, bukan HUD di dalam dunia)','经典界面（平面面板，不用场景内界面）'],
'Colour-blind letters (R G B Y on colours)':['Huruf buta warna (R G B Y di warna)','色盲字母（颜色上标 R G B Y）'],'Shadows (reload to apply)':['Bayangan (muat ulang untuk menerapkan)','阴影（刷新后生效）'],
'🌐 Language:':['🌐 Bahasa:','🌐 语言：'],
'Monkey skins:':['Skin monyet:','猴子外观：'],'Classic':['Klasik','经典'],'Textured':['Bertekstur','精细'],'Room:':['Ruangan:','场景：'],'Van':['Van','面包车'],'Jungle camp':['Kemah hutan','丛林营地'],
/* ---------- module names ---------- */
'Cable':['Kabel','电线'],'Calculator':['Kalkulator','计算器'],'Direction':['Arah','方向'],'Color Slider':['Geser Warna','颜色滑块'],'Soundboard':['Papan Suara','音板'],
'Symbol':['Simbol','符号'],'Piano':['Piano','钢琴'],'Monkey-Says':['Kata Monyet','猴子说'],'Morse':['Morse','摩斯'],'Maze':['Labirin','迷宫'],'Switch':['Saklar','开关'],
'Pressure':['Tekanan','压力'],'Slider':['Penggeser','滑杆'],'Alarm':['Alarm','警报'],'Balance':['Keseimbangan','平衡'],
'Buttons':['Tombol','按钮'],'Hot Buttons':['Tombol Panas','热按钮'],'Rotation':['Rotasi','旋转'],'Lock':['Gembok','密码锁'],
'Pressure (chaos)':['Tekanan (kacau)','压力（混乱）'],'Slider (chaos)':['Penggeser (kacau)','滑杆（混乱）'],'Alarm (chaos)':['Alarm (kacau)','警报（混乱）'],'Balance (chaos)':['Keseimbangan (kacau)','平衡（混乱）'],
'(MAYDAY)':['(MAYDAY)','（MAYDAY）'],
/* ---------- manual ---------- */
'📖 Bomb Defusal Manual':['📖 Buku Panduan Menjinakkan Bom','📖 拆弹手册'],'📖 Intro':['📖 Pengantar','📖 简介'],'Pages:':['Halaman:','页面：'],
'This bomb has':['Bom ini punya','这颗炸弹有'],'modules to defuse and':['modul untuk dijinakkan dan','个要拆除的模块，以及'],'module to defuse and':['modul untuk dijinakkan dan','个要拆除的模块，以及'],
'modules to defuse. Too many strikes = 💥.':['modul untuk dijinakkan. Terlalu banyak salah = 💥.','个要拆除的模块。失误太多 = 💥。'],'module to defuse. Too many strikes = 💥.':['modul untuk dijinakkan. Terlalu banyak salah = 💥.','个要拆除的模块。失误太多 = 💥。'],
'chaos module to keep under control. Too many strikes = 💥.':['modul kacau yang harus dijaga. Terlalu banyak salah = 💥.','个需要一直控制住的混乱模块。失误太多 = 💥。'],
'chaos modules to keep under control. Too many strikes = 💥.':['modul kacau yang harus dijaga. Terlalu banyak salah = 💥.','个需要一直控制住的混乱模块。失误太多 = 💥。'],
'You can\'t talk and you never see the bomb.':['Kamu tidak bisa bicara dan tidak pernah melihat bomnya.','你不能说话，也永远看不到炸弹。'],
'Listen to the 🙈 Blind monkey (Braille numbers, sounds) and the 🙉 Deaf monkey (colours, lights, screens). Answer with the gesture wheel: 👍 yes, 👎 no, 🫵 "name the colours one by one", 🤫 wait, 🔄 next, numbers 1–10 (10 = 0), arrows.':
 ['Dengarkan monyet 🙈 Buta (angka Braille, suara) dan monyet 🙉 Tuli (warna, lampu, layar). Jawab dengan roda gestur: 👍 ya, 👎 tidak, 🫵 "sebutkan warnanya satu per satu", 🤫 tunggu, 🔄 lanjut, angka 1–10 (10 = 0), panah.',
  '听🙈盲猴（盲文数字、声音）和🙉聋猴（颜色、灯、屏幕）说话。用手势轮回答：👍 是，👎 不是，🫵“一个一个说出颜色”，🤫 等等，🔄 下一个，数字1–10（10 = 0），箭头。'],
'The 🙉 Deaf monkey can\'t hear: it only sees your gestures. Colours can\'t be gestured: let Deaf ask "red?", "blue?" and answer 👍/👎.':
 ['Monyet 🙉 Tuli tidak bisa mendengar: ia hanya melihat gesturmu. Warna tidak bisa diperagakan: biarkan si Tuli bertanya "merah?", "biru?" lalu jawab 👍/👎.',
  '🙉聋猴听不见：它只能看到你的手势。颜色没法用手势表示：让聋猴问“红色？”“蓝色？”，你回答👍/👎。'],
'Cable module':['Modul Kabel','电线模块'],'Calculator module':['Modul Kalkulator','计算器模块'],'Direction module':['Modul Arah','方向模块'],'Color Slider module':['Modul Geser Warna','颜色滑块模块'],
'Soundboard module':['Modul Papan Suara','音板模块'],'Symbol module':['Modul Simbol','符号模块'],'Piano module':['Modul Piano','钢琴模块'],'Monkey-Says module':['Modul Kata Monyet','猴子说模块'],
'Morse module':['Modul Morse','摩斯模块'],'Maze module':['Modul Labirin','迷宫模块'],'Switch module':['Modul Saklar','开关模块'],'Pressure module':['Modul Tekanan','压力模块'],
'Slider module':['Modul Penggeser','滑杆模块'],'Alarm module':['Modul Alarm','警报模块'],'Balance module':['Modul Keseimbangan','平衡模块'],'Buttons module':['Modul Tombol','按钮模块'],
'Hot Buttons module':['Modul Tombol Panas','热按钮模块'],'Rotation module':['Modul Rotasi','旋转模块'],'Lock module':['Modul Gembok','密码锁模块'],
'Count the connected cables (3 or 4) and read the light beside them. Cut the ONE cable of the colour in the cell. The light is only a clue.':
 ['Hitung kabel yang tersambung (3 atau 4) dan baca lampu di sebelahnya. Potong SATU kabel dengan warna di sel tabel. Lampunya hanya petunjuk.','数一数连着的电线（3或4根），看旁边的灯。剪断表格里那个颜色的那一根电线。灯只是线索。'],
'cables \\ light':['kabel \\ lampu','电线 \\ 灯'],
'the Deaf monkey reads the sum on the screen; the Blind monkey types the result with the Braille keys. A light turns on.':
 ['monyet Tuli membaca soal di layar; monyet Buta mengetik hasilnya dengan tombol Braille. Sebuah lampu menyala.','聋猴读屏幕上的算式；盲猴用盲文键输入结果。然后一盏灯亮起。'],
'is the result even or odd? Row = even/odd, column = light colour → press that digit.':['apakah hasilnya genap atau ganjil? Baris = genap/ganjil, kolom = warna lampu → tekan angka itu.','结果是偶数还是奇数？行 = 偶/奇，列 = 灯的颜色 → 按那个数字。'],
'Stage 1:':['Tahap 1:','第1阶段：'],'Stage 2:':['Tahap 2:','第2阶段：'],'even':['genap','偶数'],'odd':['ganjil','奇数'],'plus':['tambah','加'],
'The Blind monkey reads the Braille number in the middle; the Deaf monkey reads the light. Row = number, column = light → press that arrow. 4 rounds (the left lights fill up from the bottom). A wrong arrow is a strike and starts the rounds over.':
 ['Monyet Buta membaca angka Braille di tengah; monyet Tuli membaca lampunya. Baris = angka, kolom = lampu → tekan panah itu. 4 ronde (lampu kiri terisi dari bawah). Panah salah = strike dan ronde diulang dari awal.','盲猴读中间的盲文数字；聋猴读灯。行 = 数字，列 = 灯 → 按那个箭头。共4轮（左边的灯从下往上亮）。按错箭头算失误，轮数从头开始。'],
'Each slider has a colour. Move it the way the table says for its colour. The light beside a slider turns green when it is right.':
 ['Setiap penggeser punya warna. Geser ke arah yang ditulis tabel untuk warnanya. Lampu di sebelahnya jadi hijau kalau benar.','每个滑块都有颜色。按表格里该颜色对应的方向推。推对了旁边的灯会变绿。'],
'One button makes a sound when the Blind monkey touches it. Row = its Braille number, column = its colour (Deaf). The small grid shows which positions to press (✕), in any order. A wrong button = strike. Two stages; the sound moves to another button.':
 ['Satu tombol berbunyi saat disentuh monyet Buta. Baris = angka Braille-nya, kolom = warnanya (Tuli). Kotak kecil menunjukkan posisi yang harus ditekan (✕), urutan bebas. Tombol salah = strike. Dua tahap; bunyinya pindah ke tombol lain.','盲猴摸到某个按钮时它会发声。行 = 它的盲文数字，列 = 它的颜色（聋猴看）。小方格显示要按哪些位置（✕），顺序不限。按错 = 失误。共两阶段；声音会换到另一个按钮。'],
'The Blind monkey turns the pointer until a symbol makes a sound. The Deaf monkey describes that symbol (careful: look-alikes!). Row = symbol, column = current stage → button colour. Wrong button = strike and back to stage 1. 4 stages.':
 ['Monyet Buta memutar penunjuk sampai sebuah simbol berbunyi. Monyet Tuli menjelaskan simbol itu (hati-hati: ada yang mirip!). Baris = simbol, kolom = tahap sekarang → warna tombol. Tombol salah = strike dan kembali ke tahap 1. 4 tahap.','盲猴转动指针直到某个符号发声。聋猴描述这个符号（小心长得像的！）。行 = 符号，列 = 当前阶段 → 按钮颜色。按错 = 失误并回到第1阶段。共4阶段。'],
'The Blind monkey touches a key: its Braille label is a note and a number (like G3). Row = that number, column = light colour (Deaf) → play the 4 notes in order (repeats count). The keys move every stage. Wrong note = strike, start the 4 notes again. 4 stages.':
 ['Monyet Buta menyentuh tuts: label Braille-nya berisi nada dan angka (misal G3). Baris = angka itu, kolom = warna lampu (Tuli) → mainkan 4 nada berurutan (nada berulang tetap dihitung). Tuts berpindah setiap tahap. Nada salah = strike, ulang 4 nada dari awal. 4 tahap.','盲猴摸琴键：它的盲文标签是一个音名加一个数字（如G3）。行 = 那个数字，列 = 灯的颜色（聋猴看）→ 按顺序弹4个音（重复的也算）。每个阶段琴键位置会变。弹错 = 失误，4个音重新弹。共4阶段。'],
'Team code for gestures: C=1 D=2 E=3 F=4 G=5 A=6 B=7.':['Kode tim untuk gestur: C=1 D=2 E=3 F=4 G=5 A=6 B=7.','手势团队暗号：C=1 D=2 E=3 F=4 G=5 A=6 B=7。'],
'One part of the round button is hot (only the Blind monkey feels it). The Deaf monkey says its colour. Column = hot colour, row = stage → answer colour. Each stage press ALL answers so far, in order (stage 3 = answer 1, 2, 3). Wrong = strike, redo the current stage.':
 ['Satu bagian tombol bundar terasa panas (hanya monyet Buta yang merasakannya). Monyet Tuli menyebut warnanya. Kolom = warna panas, baris = tahap → warna jawaban. Di setiap tahap tekan SEMUA jawaban sejauh ini, berurutan (tahap 3 = jawaban 1, 2, 3). Salah = strike, ulangi tahap ini.','圆按钮有一块是热的（只有盲猴摸得出来）。聋猴说出它的颜色。列 = 热的颜色，行 = 阶段 → 答案颜色。每个阶段按顺序按下目前为止的所有答案（第3阶段 = 答案1、2、3）。按错 = 失误，重做当前阶段。'],
'Each of the 4 boxes has its own Morse code; the box whose code is playing lights green (Deaf sees it, Blind hears it: short = dot, long = dash). Decode each digit, set every box with the ▲ above it (+1 per press, 9→0), then press ENTER. Wrong ENTER = strike.':
 ['Ke-4 kotak masing-masing punya kode Morse; kotak yang kodenya sedang berbunyi menyala hijau (Tuli melihatnya, Buta mendengarnya: pendek = titik, panjang = garis). Terjemahkan tiap angka, atur setiap kotak dengan ▲ di atasnya (+1 per tekan, 9→0), lalu tekan ENTER. ENTER salah = strike.','4个格子各有自己的摩斯码；正在播放的那个格子亮绿灯（聋猴看得到，盲猴听得到：短 = 点，长 = 划）。解出每个数字，用上面的▲设置每个格子（每按一次+1，9→0），然后按ENTER。ENTER按错 = 失误。'],
'digit':['angka','数字'],'code':['kode','代码'],
'The Blind monkey reads the Braille maze number and sees the red dot; the Deaf monkey sees the green light. Columns from the left, rows from the top. Move the red dot to the green light without crossing a wall (= strike).':
 ['Monyet Buta membaca nomor labirin Braille dan melihat titik merah; monyet Tuli melihat lampu hijau. Kolom dari kiri, baris dari atas. Gerakkan titik merah ke lampu hijau tanpa menembus dinding (= strike).','盲猴读盲文迷宫编号并看到红点；聋猴看到绿灯。列从左数，行从上数。把红点移到绿灯处，不能穿墙（穿墙 = 失误）。'],
'Deaf reads the 4 light colours left→right and picks the table with that order. Blind reads the 4 Braille numbers under the switches. For each switch, the first condition in its column that is true gives ⬆️ or ⬇️ (else the last row). "> number under red light" compares with the number under the red light. Set all 4, then ENTER.':
 ['Tuli membaca 4 warna lampu dari kiri→kanan dan memilih tabel dengan urutan itu. Buta membaca 4 angka Braille di bawah saklar. Untuk tiap saklar, syarat pertama di kolomnya yang benar menentukan ⬆️ atau ⬇️ (kalau tidak ada, baris terakhir). "> angka di bawah lampu merah" dibandingkan dengan angka di bawah lampu merah. Atur keempatnya, lalu ENTER.','聋猴从左到右读4盏灯的颜色，选出这个顺序对应的表。盲猴读开关下方的4个盲文数字。每个开关看它那一列里第一个成立的条件，决定⬆️或⬇️（都不成立就用最后一行）。“> 红灯下的数字”是和红灯下面的数字比较。4个都设好后按ENTER。'],
'< number under':['< angka di bawah','< 下方数字'],'> number under':['> angka di bawah','> 下方数字'],
'The needle keeps rising toward red. The Blind monkey presses the big button to lower it. Full = strike. Never finishes: keep an eye on it until the bomb is defused.':
 ['Jarumnya terus naik ke merah. Monyet Buta menekan tombol besar untuk menurunkannya. Penuh = strike. Tidak pernah selesai: awasi terus sampai bomnya jinak.','指针不断升向红区。盲猴按大按钮把它降下来。满了 = 失误。这个模块不会完成：拆完炸弹前要一直盯着。'],
'The handle slides toward the red end. The Blind monkey pulls it back up (tap the slot). Red end = strike. Never finishes.':
 ['Pegangannya meluncur ke ujung merah. Monyet Buta menariknya kembali (ketuk celahnya). Ujung merah = strike. Tidak pernah selesai.','滑柄会滑向红色一端。盲猴把它拉回来（点击滑槽）。到红端 = 失误。这个模块不会完成。'],
'Now and then the alarm goes off: some of the 9 buttons ring (only the Blind monkey sees which: they turn red). Press every ringing button within 10 seconds or it\'s a strike. Can go off again any time.':
 ['Sesekali alarm berbunyi: beberapa dari 9 tombol berdering (hanya monyet Buta yang melihat mana: jadi merah). Tekan semua tombol yang berdering dalam 10 detik, kalau tidak strike. Bisa berbunyi lagi kapan saja.','警报时不时会响：9个按钮中有几个在响（只有盲猴能看到是哪几个：它们会变红）。10秒内按下所有在响的按钮，否则算失误。随时可能再响。'],
'Keep the needle in the middle with the ⬅️ / ➡️ buttons. It keeps drifting; touching an edge = strike. Never finishes.':
 ['Jaga jarum tetap di tengah dengan tombol ⬅️ / ➡️. Jarumnya terus bergeser; menyentuh tepi = strike. Tidak pernah selesai.','用⬅️ / ➡️按钮让指针保持在中间。它会一直漂移；碰到边缘 = 失误。这个模块不会完成。'],
'Four buttons, each with a lamp and a display that counts its presses. The lamp colour says how often to press that button (one more press after 9 goes back to 0). Only the 🙉 Deaf monkey can read the displays. The module finishes when all four are right.':
 ['Empat tombol, masing-masing dengan lampu dan layar yang menghitung tekanannya. Warna lampu menentukan berapa kali tombol itu ditekan (setelah 9, satu tekan lagi kembali ke 0). Hanya monyet 🙉 Tuli yang bisa membaca layarnya. Modul selesai kalau keempatnya benar.','四个按钮，每个都有一盏灯和一个记录按下次数的显示屏。灯的颜色决定该按几次（到9后再按一次回到0）。只有🙉聋猴能看懂显示屏。四个都对时模块完成。'],
'One button is hot (only the 🙈 Blind monkey feels it). Row = the digit on the screen (Deaf), column = the hot button\'s colour → press the button of the answer colour. The hot button is only a clue. Four stages: the digit, the hot button and the button colours change every stage (the left lights fill up). Wrong = strike and the stages start over.':
 ['Satu tombol panas (hanya monyet 🙈 Buta yang merasakannya). Baris = angka di layar (Tuli), kolom = warna tombol panas → tekan tombol berwarna jawaban. Tombol panas hanya petunjuk. Empat tahap: angka, tombol panas, dan warna tombol berubah tiap tahap (lampu kiri terisi). Salah = strike dan tahap diulang dari awal.','有一个按钮是热的（只有🙈盲猴摸得出来）。行 = 屏幕上的数字（聋猴看），列 = 热按钮的颜色 → 按答案颜色的按钮。热按钮只是线索。共四阶段：每阶段数字、热按钮和按钮颜色都会变（左边的灯逐个亮起）。按错 = 失误，阶段从头开始。'],
'digit \\ hot':['angka \\ panas','数字 \\ 热'],'stage \\ hot':['tahap \\ panas','阶段 \\ 热'],
'Two dials, each with an arrow and its own Braille number (only 🙈 Blind reads it); one lamp (🙉 Deaf sees it). For EACH dial: row = its number, column = lamp colour → the direction its arrow must point (same table as Direction). Tap a dial to turn it a quarter clockwise. Set both, then ENTER. Two stages (new numbers and lamp). Wrong ENTER = strike and back to stage 1.':
 ['Dua putaran, masing-masing dengan panah dan angka Braille sendiri (hanya 🙈 Buta yang bisa baca); satu lampu (🙉 Tuli yang melihat). Untuk SETIAP putaran: baris = angkanya, kolom = warna lampu → arah yang harus ditunjuk panahnya (tabel sama dengan Arah). Ketuk putaran untuk memutar seperempat searah jarum jam. Atur keduanya, lalu ENTER. Dua tahap (angka dan lampu baru). ENTER salah = strike dan kembali ke tahap 1.','两个旋钮，各有一个箭头和自己的盲文数字（只有🙈盲猴能读）；一盏灯（🙉聋猴能看到）。每个旋钮：行 = 它的数字，列 = 灯的颜色 → 它的箭头该指的方向（与方向模块同一张表）。点击旋钮顺时针转四分之一圈。两个都设好后按ENTER。共两阶段（新数字和新灯）。ENTER按错 = 失误并回到第1阶段。'],
'Four rings. Each ring has a symbol and a lamp above it (Deaf sees the lamp colours). Row = the ring\'s symbol, column = its lamp colour → the digit that ring must show. The digit currently on a ring is in Braille: only 🙈 Blind can read it. Every ring starts on 1; ▲ turns a ring +1 (9 → 1). Set all four, then ENTER. Wrong ENTER = strike.':
 ['Empat cincin. Tiap cincin punya simbol dan lampu di atasnya (Tuli melihat warna lampunya). Baris = simbol cincin, kolom = warna lampunya → angka yang harus ditunjukkan cincin itu. Angka yang sedang tampil di cincin ditulis Braille: hanya 🙈 Buta yang bisa baca. Semua cincin mulai di 1; ▲ memutar cincin +1 (9 → 1). Atur keempatnya, lalu ENTER. ENTER salah = strike.','四个环。每个环有一个符号，上方有一盏灯（聋猴看灯的颜色）。行 = 环的符号，列 = 灯的颜色 → 这个环应显示的数字。环上当前的数字是盲文：只有🙈盲猴能读。每个环从1开始；▲让环+1（9 → 1）。四个都设好后按ENTER。ENTER按错 = 失误。'],
'symbol':['simbol','符号'],'lamp':['lampu','灯'],'otherwise':['selain itu','否则'],'light':['lampu','灯'],
'filled star':['bintang penuh','实心星'],'hollow star':['bintang kosong','空心星'],'filled triangle':['segitiga penuh','实心三角'],'hollow triangle':['segitiga kosong','空心三角'],
'round hourglass':['jam pasir bulat','圆沙漏'],'sharp hourglass':['jam pasir runcing','尖沙漏'],'slashed circle':['lingkaran dicoret','斜线圆'],'ring in circle':['cincin dalam lingkaran','圆中环'],'moon':['bulan','月亮'],
'red':['merah','红'],'blue':['biru','蓝'],'yellow':['kuning','黄'],'green':['hijau','绿'],'white':['putih','白'],'black':['hitam','黑'],'purple':['ungu','紫'],'orange':['oranye','橙'],
'❮ page':['❮ hlm','❮ 上页'],'page ❯':['hlm ❯','下页 ❯'],
/* ---------- campaign ---------- */
'First Cut':['Potongan Pertama','第一刀'],'Do the Math':['Hitung Dulu','算一算'],'Which Way?':['Ke Mana?','往哪走？'],'Slide to Defuse':['Geser untuk Menjinakkan','滑动拆弹'],'Easy Peel':['Kupas Gampang','轻松剥皮'],
'Can You Hear It?':['Kedengaran?','你听到了吗？'],'Signs':['Tanda-tanda','暗号'],'Banana Sonata':['Sonata Pisang','香蕉奏鸣曲'],'Medium Rare':['Setengah Matang','五分熟'],'Under Pressure':['Di Bawah Tekanan','压力山大'],
'Monkey See':['Monyet Melihat','猴子看'],'Beep Boop':['Bip Bup','哔哔啵'],'Lost in the Jungle':['Tersesat di Hutan','迷失丛林'],'Flip It':['Balik!','翻过来'],'Hard Shell':['Kulit Keras','硬壳'],
'Slippery':['Licin','滑溜溜'],'Wake Up!':['Bangun!','醒醒！'],'Steady Hands':['Tangan Mantap','稳住手'],'Lights Out':['Lampu Padam','熄灯'],'Monkey Business':['Ulah Monyet','猴子捣乱'],
'Double Trouble':['Masalah Ganda','双重麻烦'],'Concert Hall':['Gedung Konser','音乐厅'],'Maze Runner':['Pelari Labirin','迷宫奔跑者'],'Switcheroo':['Tukar-tukaran','偷梁换柱'],'Jungle Chaos':['Kekacauan Hutan','丛林混乱'],
'Total Recall':['Ingat Semua','全面回忆'],'Blackout Banana':['Pisang Padam','停电香蕉'],'Monkey Panic':['Monyet Panik','猴子恐慌'],'Almost Ripe':['Hampir Matang','快熟了'],'Banana King':['Raja Pisang','香蕉之王'],
/* ---------- v10/v11 additions ---------- */
'🌍 Public rooms':['🌍 Room publik','🌍 公开房间'],'No open rooms right now.':['Belum ada room terbuka.','目前没有公开房间。'],'🔎 Quick join':['🔎 Gabung cepat','🔎 快速加入'],
'📣 List my room publicly':['📣 Tampilkan room-ku di daftar publik','📣 公开我的房间'],'👑 The host left – you are the new host.':['👑 Host keluar – sekarang kamu host-nya.','👑 房主离开了 – 你成了新房主。'],
'👑 Host moved, reconnecting…':['👑 Host pindah, menyambung ulang…','👑 房主已转移，正在重新连接…'],
'2-player (fan variant)':['2 pemain (varian fans)','双人（粉丝变体）'],
};
const L={en:-1,id:0,zh:1};
const RX=[
  [/^(\d+)\. (.+)$/,(m,t)=>m[1]+'. '+t(m[2])],
  [/^(Maze|stage|Stage|switch|Switch|Wave|wave) (\d+)(:?)$/,(m,t,l)=>({id:{Maze:'Labirin',stage:'tahap',Stage:'Tahap',switch:'saklar',Switch:'Saklar',Wave:'Gelombang',wave:'gelombang'},zh:{Maze:'迷宫',stage:'第',Stage:'第',switch:'开关',Switch:'开关',Wave:'第',wave:'第'}})[l][m[1]]+(l==='zh'&&/stage|wave/i.test(m[1])?m[2]+(/stage/i.test(m[1])?'阶段':'波'):' '+m[2])+(m[3]?(l==='zh'?'：':':'):'')],
  [/^is ([\d, ]+) → (.+)$/,(m,t,l)=>(l==='zh'?'是 ':'adalah ')+m[1]+' → '+m[2]],
  [/^(.+?) → (.+)$/,(m,t)=>{const a=t(m[1]);return a===m[1]?null:a+' → '+m[2];}],
  [/^(.+?) \((chaos)\)$/,(m,t,l)=>t(m[1])+(l==='zh'?'（混乱）':' (kacau)')],
  [/^(.+?)⚡$/,(m,t)=>{const a=t(m[1]);return a===m[1]?null:a+'⚡';}],
];
const I18N={lang:'en',_orig:new WeakMap(),_attr:new WeakMap(),_obs:null,_busy:false,
  /* translate one English string into the current language (returns the input when unknown) */
  t(s,lang){lang=lang||this.lang;const i=L[lang];if(i==null||i<0||!s)return s;const tr=x=>this.t(x,lang);
    const e=D[s];if(e)return e[i];
    const m=s.match(/^([^A-Za-z(<>"]*?)\s*([A-Za-z(<>"].*?)\s*$/);   /* leading emoji/symbols kept */
    if(m&&m[1]&&D[m[2]])return m[1]+' '+D[m[2]][i];
    for(const [re,fn] of RX){const r=s.match(re);if(r){const o=fn(r,tr,lang);if(o!=null&&o!==s)return o;}}
    if(s.includes(' · ')){const parts=s.split(' · ');const o=parts.map(p=>p.includes(', ')?p.split(', ').map(tr).join(lang==='zh'?'、':', '):tr(p)).join(' · ');if(o!==s)return o;}
    if(s.includes(', ')&&s.split(', ').every(p=>tr(p)!==p))return s.split(', ').map(tr).join(lang==='zh'?'、':', ');
    return s;},
  node(n){if(n.nodeType===3){const cur=n.nodeValue;let o=this._orig.get(n);
      if(!o||(cur!==o.en&&cur!==o.out)){o={en:cur};this._orig.set(n,o);}   /* the game wrote new English text */
      const tr=cur.trim()?this._wrap(o.en):o.en;o.out=tr;if(cur!==tr)n.nodeValue=tr;return;}
    if(n.nodeType!==1||n.tagName==='SCRIPT'||n.tagName==='STYLE'||(n.closest&&n.closest('[data-noi18n]')))return;
    for(const a of ['placeholder','title','aria-label']){if(!n.hasAttribute(a))continue;const cur=n.getAttribute(a);const k=n;let m=this._attr.get(k);if(!m){m={};this._attr.set(k,m);}
      let o=m[a];if(!o||(cur!==o.en&&cur!==o.out)){o={en:cur};m[a]=o;}o.out=this.t(o.en.trim())||o.en;if(cur!==o.out)n.setAttribute(a,o.out);}
    for(const c of n.childNodes)this.node(c);},
  _wrap(s){const t=s.trim();if(!t||!/[A-Za-z]/.test(t))return s;const o=this.t(t);if(o===t)return s;const lead=s.match(/^\s*/)[0],tail=s.match(/\s*$/)[0];return lead+o+tail;},
  apply(root){this._busy=true;try{this.node(root||document.body);}finally{this._busy=false;}document.documentElement.lang=this.lang==='zh'?'zh-Hans':this.lang;},
  set(lang){if(!(lang in L))lang='en';this.lang=lang;this._dirty=true;try{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.lang=lang;localStorage.setItem('bnr_settings',JSON.stringify(s));}catch(e){}
    this.watch();this.apply();},
  watch(){if(this._obs||typeof MutationObserver==='undefined'||!document.body)return;
    this._obs=new MutationObserver(list=>{if(this._busy||this.lang==='en'&&!this._dirty)return;this._busy=true;try{for(const r of list){
        if(r.type==='characterData')this.node(r.target);else if(r.type==='attributes')this.node(r.target);else for(const n of r.addedNodes)this.node(n);}}finally{this._busy=false;}});
    this._obs.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});},
  init(){let l='en';try{l=JSON.parse(localStorage.getItem('bnr_settings')||'{}').lang||'en';}catch(e){}const q=new URLSearchParams(location.search).get('lang');if(q)l=q;
    this.lang=l in L?l:'en';this._dirty=this.lang!=='en';this.watch();if(this.lang!=='en')this.apply();},
  D,
};
globalThis.I18N=I18N;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>I18N.init());else I18N.init();
})();
