/* =========================================================
 * 圣诞留言树 · 配置
 * 只改这一个文件就能把你的树配置好
 * =======================================================*/
window.XMAS_CONFIG = {
  /* 配置版本：改了配置结构就+1。浏览器里版本对不上的旧设置会自动作废。 */
  version: 10,

  /* 树主人：显示成「XX的圣诞树」。
     名字只认这一个配置（+管理员在设置里解锁后的本机覆盖），
     普通访客怎么点都改不了别人的树名。 */
  owner: { name: '撒耶', emoji: '🎄' },

  /* 多棵树：人多了自动分树，右下角可以切换。
     一棵树最多 10 个人（对应树上 1/2/3/4 共 10 个位置）；满了自动排到下一棵。
     trees 里只写想显示的名字，不够会自动加「第 N 棵树」。 */
  maxPeoplePerTree: 10,
  trees: [
    { id: 't1', name: '撒耶的树' },
    { id: 't2', name: '小鹿的树' },
    { id: 't3', name: '雪夜的树' },
    { id: 't4', name: '姜饼人的树' },
    { id: 't5', name: '铃铛的树' }
  ],

  /* 管理员门：只有解锁后才能在设置里改树主人。
     hash = sha256('账号:密码')，明文不落盘。
     换密码：算 sha256('Saye:新密码') 替换下面这串。 */
  admin: {
    user: 'Saye',
    hash: '23f2ab53af75c69c31ff11731dcdf66d4f316dfc21955db7d3e3b13032d610d7'
  },

  /* 开拆时间：到点后所有人可见全部留言内容 */
  revealAt: '2026-12-24T20:00:00+08:00',

  /* false = 不用等 20:00，打开就能看到全部留言内容（默认）
     true  = 到 revealAt 才解锁，之前只看得到头像和名字 */
  lockUntilReveal: false,

  /* 一个人最多挂几个 */
  maxPerPerson: 3,

  /* 单条字数上限 */
  maxLen: 1000,

  /* 演示数据：关掉后只显示真实留言 */
  seedDemo: false,

  /* 分享出去的地址，留空则用当前地址 */
  shareUrl: '',

  /* ── 留言保存在哪儿 ──────────────────────────────
   * local     本机 localStorage，零配置，但只有这台设备看得到
   * supabase  免费、永久、带 CORS，几分钟就能建好（推荐共享）
   * github    直接写回仓库的 data/messages.json（需要 token）
   *
   * Supabase 建表 SQL（SQL Editor 里跑一次）：
   *   create table if not exists public.messages (
   *     id text primary key,
   *     name text not null,
   *     avatar jsonb not null default '{}'::jsonb,
   *     text text not null,
   *     question text,
   *     private boolean not null default false,
   *     at timestamptz not null default now(),
   *     device text
   *   );
   *   alter table public.messages enable row level security;
   *   create policy "xmas read"   on public.messages for select using (true);
   *   create policy "xmas insert" on public.messages for insert with check (true);
   * 建好后把 Project URL 和 anon public key 填到下面（或页面右上角「…」里填）
   * ──────────────────────────────────────────── */
  storage: {
    /* 想让「所有人既能留言又能看到」，就用 github 模式：
       把仓库名和 token 填好，推到 GitHub Pages 即可。
       没填 token 也能读（页面会直接读仓库里的 messages.json），只是别人写不进去。 */
    mode: 'supabase',

    supabase: {
      url: 'https://sakdqzrvhcobizyyilbi.supabase.co',            // https://xxxx.supabase.co
      key: 'sb_publishable_OZpRFlYn2o-wepxgNfuoiw_ebC00AsH',            // anon public key
      table: 'messages'
    },

    github: {
      repo: 'Saye1111798/Saye1111798.github.io',   // ← 你的仓库（用户主页仓库）
      path: 'data/messages.json',
      branch: 'main',                   // ← 仓库默认分支是 master 就改成 master
      token: ''                         // ← 把 github_pat_ 开头的一整串粘到这里
    }
  }
};

/* =========================================================
 * 可选头像（相册上传之外的小头像）
 * =======================================================*/
window.XMAS_AVATARS = [
  /* 经典 */
  { id: 'santa',   label: '圣诞老人', emoji: '🎅', cat: '经典', bg: 'linear-gradient(160deg,#FFE9D6,#FFD1B0)' },
  { id: 'tree',    label: '圣诞树',   emoji: '🎄', cat: '经典', bg: 'linear-gradient(160deg,#E3F7E8,#BFEAD1)' },
  { id: 'snowman', label: '雪人',     emoji: '⛄', cat: '经典', bg: 'linear-gradient(160deg,#EAF4FF,#CFE6FA)' },
  { id: 'bell',    label: '圣诞铃',   emoji: '🔔', cat: '经典', bg: 'linear-gradient(160deg,#FFF4D8,#FFE2A8)' },
  { id: 'sock',    label: '圣诞袜',   emoji: '🧦', cat: '经典', bg: 'linear-gradient(160deg,#FFE6E2,#FFC9C1)' },
  { id: 'ginger',  label: '姜饼人',   emoji: '🍪', cat: '经典', bg: 'linear-gradient(160deg,#F8ECDC,#EBD4B4)' },
  { id: 'deer',    label: '小驯鹿',   emoji: '🦌', cat: '经典', bg: 'linear-gradient(160deg,#F6E8D8,#E3C9A8)' },
  { id: 'gift',    label: '礼物',     emoji: '🎁', cat: '经典', bg: 'linear-gradient(160deg,#FFE7EC,#FFC7D4)' },
  { id: 'candle',  label: '小蜡烛',   emoji: '🕯️', cat: '经典', bg: 'linear-gradient(160deg,#FFF3E0,#FFDFB2)' },
  { id: 'star',    label: '星星',     emoji: '⭐', cat: '经典', bg: 'linear-gradient(160deg,#FFF7DC,#FFE6A3)' },

  /* 热门 */
  { id: 'hotpot',  label: '小火锅',   emoji: '🍲', cat: '热门', bg: 'linear-gradient(160deg,#FFEBDD,#FFCFAE)' },
  { id: 'cat',     label: '圣诞小猫', emoji: '🐱', cat: '热门', bg: 'linear-gradient(160deg,#FFF1DE,#FFDCB6)' },
  { id: 'dog',     label: '小狗',     emoji: '🐶', cat: '热门', bg: 'linear-gradient(160deg,#FFF2DF,#F3D9BC)' },
  { id: 'coffee',  label: '热咖啡',   emoji: '☕', cat: '热门', bg: 'linear-gradient(160deg,#F3E7DA,#E2CBB6)' },
  { id: 'moon',    label: '月亮',     emoji: '🌙', cat: '热门', bg: 'linear-gradient(160deg,#E8EAFB,#CCD2F5)' },
  { id: 'flake',   label: '雪花',     emoji: '❄️', cat: '热门', bg: 'linear-gradient(160deg,#E6F4FF,#C8E5FB)' },
  { id: 'heart',   label: '爱心',     emoji: '💖', cat: '热门', bg: 'linear-gradient(160deg,#FFE8F1,#FFC6DE)' },
  { id: 'tea',     label: '热奶茶',   emoji: '🧋', cat: '热门', bg: 'linear-gradient(160deg,#F6E9DA,#E7CDB4)' },
  { id: 'paw',     label: '小爪子',   emoji: '🐾', cat: '热门', bg: 'linear-gradient(160deg,#F1E9E2,#DED0C4)' },
  { id: 'santa2',  label: '圣诞老公公', emoji: '🧑‍🎄', cat: '热门', bg: 'linear-gradient(160deg,#FFE6E6,#FFC2C2)' },

  /* 玩梗 */
  { id: 'cool',    label: '显眼包',   emoji: '😎', cat: '玩梗', bg: 'linear-gradient(160deg,#FFF6D9,#FFE49B)' },
  { id: 'pie',     label: '画大饼',   emoji: '🥞', cat: '玩梗', bg: 'linear-gradient(160deg,#FFF1DC,#F5D6A8)' },
  { id: 'work',    label: '打工魂',   emoji: '💼', cat: '玩梗', bg: 'linear-gradient(160deg,#EFEFEA,#D8D8CE)' },
  { id: 'fish',    label: '摸鱼',     emoji: '🐟', cat: '玩梗', bg: 'linear-gradient(160deg,#E4F5FF,#BFE4F8)' },
  { id: 'sleep',   label: '躺平',     emoji: '🛌', cat: '玩梗', bg: 'linear-gradient(160deg,#EFEAFE,#D5CAF7)' },
  { id: 'rice',    label: '干饭王',   emoji: '🍚', cat: '玩梗', bg: 'linear-gradient(160deg,#FFF7E6,#F3E3C2)' },
  { id: 'melt',    label: '摆烂',     emoji: '🫠', cat: '玩梗', bg: 'linear-gradient(160deg,#FFF0D6,#FFD79A)' },
  { id: 'spin',    label: '内卷陀螺', emoji: '🌀', cat: '玩梗', bg: 'linear-gradient(160deg,#E9F1FF,#C6DCFA)' },

  /* 心动好运 */
  { id: 'horse',   label: '马上有钱', emoji: '🐴', cat: '心动好运', bg: 'linear-gradient(160deg,#FFF3D6,#FFD98F)' },
  { id: 'target',  label: '一定上岸', emoji: '🎯', cat: '心动好运', bg: 'linear-gradient(160deg,#FFE9E5,#FFC4BB)' },
  { id: 'money',   label: '暴富',     emoji: '💰', cat: '心动好运', bg: 'linear-gradient(160deg,#FFF6CE,#FFE071)' },
  { id: 'clover',  label: '好运连连', emoji: '🍀', cat: '心动好运', bg: 'linear-gradient(160deg,#E8F8E4,#C3E9BC)' },
  { id: 'love',    label: '脱单',     emoji: '💘', cat: '心动好运', bg: 'linear-gradient(160deg,#FFE7F0,#FFC0D8)' },
  { id: 'hundred', label: '满分',     emoji: '💯', cat: '心动好运', bg: 'linear-gradient(160deg,#FFEDE8,#FFC8BC)' },
  { id: 'wish',    label: '心想事成', emoji: '✨', cat: '心动好运', bg: 'linear-gradient(160deg,#FFF7E2,#FFE7AE)' },
  { id: 'blossom', label: '桃花',     emoji: '🌸', cat: '心动好运', bg: 'linear-gradient(160deg,#FFEAF1,#FFCBDE)' },
  { id: 'koi',     label: '锦鲤',     emoji: '🎏', cat: '心动好运', bg: 'linear-gradient(160deg,#E7F2FF,#C2DCF7)' },
  { id: 'lucky',   label: '锦鲤附体', emoji: '🐠', cat: '心动好运', bg: 'linear-gradient(160deg,#E9F7FF,#C3E7F8)' }
];

/* =========================================================
 * 面板里的「小问题」
 * =======================================================*/
window.XMAS_QUESTIONS = [
  '今年你最想偷偷替 TA 实现哪个愿望？',
  '如果只能送 TA 一件礼物，你会送什么？',
  '你最想和 TA 一起过的平安夜是什么样子的？',
  '今年 ta 有哪一件小事，让你偷偷开心了很久？',
  '假如可以对 TA 说一句不敢当面说的话，会是什么？',
  '你希望明年这个时候，TA 在做什么？',
  '你们之间最默契的一件小事是什么？',
  '今年的遗憾，你会怎么帮 TA 补上？',
  '想给 TA 的圣诞袜里塞点什么？',
  '新的一年，你最想对 TA 说的一句话是？'
];

/* =========================================================
 * 「随机一句」素材
 * =======================================================*/
window.XMAS_PHRASES = [
  '愿你今年的所有辛苦，都在雪落下来的时候被原谅。',
  '圣诞快乐，我偷偷把你的名字写在了第一片雪上。',
  '希望你今年的愿望都能兑现，包括那些没说出口的。',
  '愿你被爱，被记得，被偏爱，被这个世界温柔以待。',
  '平安夜记得抬头，我把星星挂在你回家的路上。',
  '今年的雪很轻，像我想对你说又没说的那句。',
  '愿你新的一年，钱多事少离家近，烦恼绕道走。',
  '祝你以后每个冬天，都有人替你暖手。',
  '想请你吃一整年的热火锅，从今年冬天开始。',
  '愿你的生活像这棵树，越往上越有光。',
  '我把今年的好运打包挂在这里，你随时来取。',
  '愿你所求皆如愿，所行皆坦途，所遇皆温柔。',
  '圣诞快乐，愿你被生活偷偷偏爱一万次。',
  '新的一年，希望我们都不用再勉强自己。',
  '愿你所有的深夜，都有人回消息。',
  '祝你圣诞快乐，也祝你以后每天都不必假装快乐。'
];
