import { useSyncExternalStore } from 'react';
import { getLocales } from 'expo-localization';
import { getItem, setItem } from './storage';

/**
 * Tiny key-on-English translator.
 *
 * Instead of inventing a key for every sentence, the English copy is the key.
 * That keeps the code readable and means a missing translation falls back to
 * English instead of showing a raw key. New copy can be translated by adding a
 * line to ZH below.
 */
export type Lang = 'en' | 'zh';

const STORAGE_KEY = 'dishfilm.lang';

function detect(): Lang {
  try {
    const locale = getLocales()[0];
    const code = (locale?.languageCode ?? 'en').toLowerCase();
    const region = (locale?.regionCode ?? '').toUpperCase();
    // China store/region gets Chinese even when the phone language is English.
    if (code.startsWith('zh') || region === 'CN') return 'zh';
    return 'en';
  } catch {
    return 'en';
  }
}

let current: Lang = detect();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLanguage(): Lang {
  return current;
}

export function locale(): string {
  return current === 'zh' ? 'zh-CN' : 'en-US';
}

export function setLanguage(lang: Lang, persist = true) {
  current = lang;
  listeners.forEach((listener) => listener());
  if (persist) setItem(STORAGE_KEY, lang).catch(() => {});
}

/** Reads the saved choice; the device language is used until then. */
export async function loadLanguage(): Promise<Lang> {
  try {
    const saved = await getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') setLanguage(saved, false);
  } catch {
    // Storage is unavailable; the device locale stays in charge.
  }
  return current;
}

export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getLanguage, getLanguage);
  return {
    lang,
    t,
    setLanguage: (next: Lang) => setLanguage(next),
  };
}

export function t(text: string, vars?: Record<string, string | number>): string {
  const template = current === 'zh' ? ZH[text] ?? text : text;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

/* ------------------------------------------------------------------ copy */

const ZH: Record<string, string> = {
  /* navigation */
  'Create': '创作',
  'Library': '作品',
  'Profile': '我的',
  'Go back': '返回',
  'Close': '关闭',

  /* welcome */
  'Photo to video': '照片变视频',
  'Snap any dish.': '拍一张就行。',
  'One photo is all it takes. DishFilm identifies the dish, the ingredients and the cooking steps.':
    '一张照片就够了。DishFilm 会识别菜品、食材和烹饪步骤。',
  'AI recipe writer': 'AI 写菜谱',
  'We write the recipe.': '菜谱交给我们。',
  'Nutrition, servings and methods — ready to review and edit before anything is rendered.':
    '营养、份量和做法先写好，渲染前你都可以修改。',
  'Studio in your pocket': '随身小影棚',
  'Get a video in minutes.': '几分钟出片。',
  'Choose a kitchen, a host and a voice. We storyboard and render a short video preview.':
    '选厨房、主播和配音，我们生成分镜并渲染一段短视频。',
  'Skip': '跳过',
  'Continue': '继续',
  'Get started': '开始使用',
  'Slide {n}': '第 {n} 页',
  'Free to start · 3 video previews every month': '免费开始 · 每月 3 次视频预览',

  /* home */
  'Open profile': '打开个人中心',
  'Pro': '专业版',
  'Free plan': '免费版',
  'Photo · recipe · film': '照片 · 菜谱 · 短片',
  'What are we cooking?': '今天做什么？',
  'Snap one photo. DishFilm writes the recipe, counts the nutrition and renders a short food film.':
    '拍一张照片。DishFilm 写菜谱、算营养，再渲染一段美食短片。',
  'Start with a photo': '从一张照片开始',
  'My fridge': '我的冰箱',
  'Track what you have': '管理现有食材',
  'Saved films': '收藏作品',
  '{n} kept': '已收藏 {n} 个',
  'Nothing saved yet': '还没有收藏',
  'This month': '本月额度',
  'DishFilm Pro': 'DishFilm 专业版',
  'Free': '免费',
  'Video previews': '视频预览',
  'Photo analyses': '照片识别',
  'Manage subscription': '管理订阅',
  'Unlock more with Pro': '升级专业版解锁更多',
  'Pro subscriptions are available in the iOS app.': '订阅功能仅在 iOS 应用内提供。',
  'Recent films': '最近作品',
  'Pick up where you left off': '接着上次的进度继续',
  'Your first film starts with one photo': '第一支短片，从一张照片开始',
  'Dinner, leftovers, a fridge raid — we will make it look cinematic.':
    '晚餐、剩菜、冰箱清仓——都能拍出电影感。',
  'What is in the fridge?': '冰箱里有什么？',
  'Scan a shelf and get ideas for tonight.': '扫一层冰箱，想想今晚吃什么。',

  /* wink-style primary screens */
  'Photo': '照片',
  'Generate film': '生成大片',
  'Dish recognition': '菜品识别',
  'Nutrition': '营养',
  'Storyboard script': '分镜脚本',
  'Style': '风格',
  'AI voice': 'AI 配音',
  'Recently drafted': '最近草稿',
  'Bilingual': '中英双语',
  'My saves': '我的收藏',
  'Enhance quality': '画质增强',
  'Watermark-free': '去除水印',
  'Save draft': '保存草稿',
  'Membership': '会员中心',
  'Tools': '创作工具',
  'Your kitchen studio': '你的厨房片场',
  '{n} films': '{n} 支短片',
  'All': '全部',
  'Recently': '最近',
  'Unfinished': '未完成',
  'No films here yet': '这里还没有作品',
  'Try another filter': '换个分类看看，或创作一支新短片。',
  '{n} scenes': '{n} 个镜头',
  'Film': '短片',
  'Export': '导出',
  'Save & share': '保存并分享',
  'Voiceover': '旁白',
  'Scenes': '镜头',
  'Duration': '时长',
  'Recipe': '菜谱',
  'Share': '分享',
  'Tap a scene': '点选镜头查看',
  'Coming soon': '即将上线',
  'Meat': '肉类',
  'Seafood': '海鲜',
  'Pasta': '面食',
  'Veggie': '素食',
  'Dessert': '甜点',
  'Food': '美食',

  /* analyse */
  'New dish film': '新菜品短片',
  'Step 1 of 3 · Photo': '第 1 / 3 步 · 照片',
  'Identify this dish': '识别这道菜',
  'Choose a photo': '选择照片',
  'Photo ready to analyse': '照片已就绪',
  'One clear photo of your fridge is enough. We suggest the food and you confirm it.':
    '一张清晰的冰箱照片就够，我们给出食材建议，由你确认。',
  'We suggest what is inside and estimate shelf life — you confirm the list.':
    '我们识别里面的食材并估算保质期，清单由你确认。',
  'Shelf life is estimated by food type, not read from the printed date.':
    '保质期按食材类型估算，不会读取包装上的日期。',
  'Your film is ready': '视频已生成',
  'Your storyboard is ready': '分镜已生成',
  'The video for “{name}” has finished generating.': '《{name}》的视频已经生成完成。',
  'The storyboard is ready. Video generation is not enabled on this server.':
    '分镜已生成；当前服务器还未开启视频生成。',
  'Watch now': '立即观看',
  'View storyboard': '查看分镜',
  'Later': '稍后',
  'Starting your film': '正在开始生成',
  'Saving the recipe': '保存菜谱',
  'Directing the scenes': '生成分镜',
  'Queuing the render': '提交渲染',
  'Drop in your dish': '放入你的菜品照片',
  'Tap to choose a photo from your library, or use the camera below.':
    '点击从相册选择，或用下方相机拍摄。',
  'Opening camera…': '正在打开相机…',
  'Take a photo': '拍照',
  'Use the camera now': '现在拍一张',
  'Opening photos…': '正在打开相册…',
  'Photo library': '照片相册',
  'Pick an existing shot': '选择已有照片',
  'For the cleanest read': '拍得更清楚的建议',
  'Shoot from above with the whole plate in frame.': '从上往下拍，整盘入镜。',
  'Use soft daylight; avoid harsh shadows and flash.': '用柔和自然光，避免强阴影和闪光灯。',
  'Keep sauces and garnishes visible — they help identification.':
    '保留酱汁和配菜，它们有助于识别。',
  'Nutrition is estimated from the photo and is not a lab measurement.':
    '营养数据根据照片估算，并非实验室检测结果。',
  'Reading your dish': '正在读取菜品',
  'Starting recognition…': '正在开始识别…',
  'The job keeps running on the server even if you leave this screen.':
    '即使离开此页面，识别任务也会在服务器继续运行。',
  'Reading photo…': '正在识别照片…',
  'You can leave this screen. The result will be saved when it is ready.':
    '你可以离开此页面，识别完成后结果会保存。',
  'Recognition in progress': '识别进行中',
  'Tap to check the result. The server keeps working in the background.':
    '点按查看结果，服务器会在后台继续处理。',
  'How DishFilm works': 'DishFilm 怎么用',
  'Three steps, one short film.': '三步，做出一支短片。',
  'Dismiss guide': '关闭引导',
  'Dish, fridge or pantry.': '菜品、冰箱或储物柜。',
  'Check the recipe': '确认菜谱',
  'Fix names, servings and style.': '修改名称、份量和风格。',
  'Get the film': '生成短片',
  'Render, save and share.': '渲染、保存和分享。',
  'Uploading the photo': '上传照片',
  'Analysing your dish…': '正在分析菜品…',
  'Analysing in the background': '正在后台分析',
  'Continue in background': '转到后台继续',
  'Show progress': '查看进度',
  'Change': '更换',
  'Still reading — complex photos can take up to 90 seconds.': '仍在读取 — 复杂照片最多需要约 90 秒。',
  'Larger photos take a little longer. You can keep waiting or continue in the background.':
    '大图会稍慢一些。你可以继续等待，或转到后台。',
  'You can keep this screen open. Tap to see the progress again.':
    '可以停留在此页面。点按可再次查看进度。',
  'You can keep this screen open. Tap to see the full progress.':
    '可以停留在此页面。点按查看完整进度。',
  'Spotting ingredients': '识别食材',
  'Estimating nutrition': '估算营养',
  'Writing the recipe': '撰写菜谱',
  'We could not identify this dish. Try a clearer photo.':
    '没能识别这道菜，换一张更清晰的照片试试。',

  /* recognition */
  'Review': '确认',
  'Step 2 of 3 · Recipe': '第 2 / 3 步 · 菜谱',
  'Could not load this dish': '无法加载这道菜',
  'Dish not recognised': '未识别出菜品',
  'Try another photo': '换一张照片',
  'We could not identify this dish. Try another photo with the whole plate in frame.':
    '没能识别这道菜，换一张整盘入镜的照片试试。',
  'Create video preview': '生成视频预览',
  'One video preview is used when rendering starts.': '开始渲染时会消耗一次视频预览额度。',
  'We think this is': '我们认为这是',
  '{n}% match': '匹配度 {n}%',
  'Base {n} servings': '基准 {n} 人份',
  'Check the name, servings and ingredients below. Everything you fix here is fed into the recipe and the film.':
    '核对下面的名称、份量和食材。这里的修改会同步到菜谱和短片。',
  'Per serving': '每份',
  'estimate': '估算',
  'Energy': '热量',
  'Protein': '蛋白质',
  'Fat': '脂肪',
  'Carbs': '碳水',
  'Recipe details': '菜谱信息',
  'Dish name': '菜名',
  'Name this dish': '给这道菜起个名字',
  'Servings': '份量',
  'Units': '单位',
  'Ingredients': '食材',
  'Amounts scale to {n} servings': '用量按 {n} 人份换算',
  'Ingredient': '食材名称',
  'Remove ingredient {n}': '删除第 {n} 个食材',
  'Add an ingredient': '添加食材',
  'Method': '做法',
  '{n} steps': '{n} 个步骤',
  'Video style': '视频风格',
  'This shapes the storyboard and narration': '影响分镜和旁白',
  'Kitchen mood': '厨房氛围',
  'Host': '主播',
  'Narration voice': '配音',
  'Loading style options…': '正在加载风格选项…',

  /* preview */
  'Your film': '你的短片',
  'Step 3 of 3 · {date}': '第 3 / 3 步 · {date}',
  'Remove from library': '从作品库移除',
  'Save to library': '保存到作品库',
  'Cancel rendering': '取消渲染',
  'Saved': '已保存',
  'Save': '保存',
  'Share film': '分享短片',
  'Share recipe': '分享菜谱',
  'Back to library': '返回作品库',
  'Rendering your film': '正在渲染短片',
  'Render failed': '渲染失败',
  'Candidate film': '候选短片',
  'Storyboard first, then the video. You can leave this screen.':
    '先生成分镜，再渲染视频。你可以离开这个页面。',
  'Your preview is ready. Save it to keep it in the library.':
    '预览已就绪，保存后会留在作品库里。',
  'This preview did not finish.': '这次预览没有完成。',
  'In the studio': '渲染中',
  'Queued behind other renders. We will start as soon as a slot opens.':
    '正在排队，有渲染位就立刻开始。',
  'Writing scenes, shots and narration. This usually finishes in a minute or two.':
    '正在撰写场景、镜头和旁白，通常一两分钟完成。',
  'Preview could not be made': '无法生成预览',
  'Something went wrong while rendering. Your monthly allowance was refunded.':
    '渲染时出错，本月额度已退还。',
  'Rendering cancelled': '已取消渲染',
  'Your monthly preview allowance was refunded. You can start again any time.':
    '本月预览额度已退还，随时可以重新开始。',
  'Storyboard': '分镜',
  '{scenes} scenes · about {minutes} min': '{scenes} 个镜头 · 约 {minutes} 分钟',
  '{servings} servings · {unit} · {count} ingredients': '{servings} 人份 · {unit} · {count} 种食材',  'Estimated per serving, not a lab measurement.': '每份估算值，并非实验室检测结果。',
  'Delete this film': '删除这支短片',
  'Delete this film?': '删除这支短片？',
  'The preview and its recipe will be removed from your library.':
    '预览和菜谱都会从作品库中移除。',
  'Delete': '删除',
  'Cancel': '取消',

  /* library */
  'Saved films and recipes': '收藏的短片和菜谱',
  'Loading your films…': '正在加载作品…',
  'Keep the previews you love and find them here, even after the render allowance resets.':
    '收藏喜欢的预览，额度重置后也能在这里找到。',
  '{n} film kept for later': '已收藏 {n} 支短片',
  '{n} films kept for later': '已收藏 {n} 支短片',
  'Finish a preview, tap Save, and it will live here with its full recipe.':
    '完成一次预览后点保存，短片和完整菜谱都会留在这里。',
  'Create a film': '创作一支短片',
  '{n} servings · {date}': '{n} 人份 · {date}',

  /* fridge */
  'Loading…': '加载中…',
  '{n} item tracked': '已记录 {n} 件食材',
  '{n} items tracked': '已记录 {n} 件食材',
  'Scan fridge': '扫描冰箱',
  'Items': '食材',
  'Use soon': '尽快使用',
  'Past date': '已过期',
  'One photo': '一张照片',
  'Scan a shelf': '扫描一层冰箱',
  'We read the labels, quantities and best-before dates for you.':
    '自动读取标签、数量和保质期。',
  'Your fridge is empty': '冰箱还是空的',
  'Scan a shelf and DishFilm keeps an eye on what you have, what is about to expire and what to cook next.':
    '扫描一层冰箱，DishFilm 帮你记着有什么、什么快过期、接下来做什么菜。',
  'Scan my fridge': '扫描我的冰箱',
  'Today': '今天',
  '{n}d left': '剩 {n} 天',
  'Remove {name}': '移除 {name}',
  'Remove item?': '移除食材？',
  'Mark {name} as used or thrown away?': '把 {name} 标记为已用掉或丢弃？',
  'Remove': '移除',
  "Tonight's ideas": '今晚的灵感',
  'Cook from what you already have': '用现有食材做菜',
  'Refresh': '换一批',
  'Suggest': '推荐',
  'What can I make tonight?': '今晚能做什么？',
  'We match your fridge against quick dishes, then tell you what (if anything) you still need to buy.':
    '把冰箱里的食材和快手菜匹配，再告诉你还缺什么。',
  'Suggest dishes': '推荐菜品',
  'Thinking…': '思考中…',
  'Add a few items first.': '先添加几件食材。',
  '{n} min · {n} servings': '{n} 分钟 · {n} 人份',
  'Ideas are suggestions. Check food safety before eating.': '推荐仅供参考，食用前请确认食品安全。',

  /* food scan mode */
  'Food scan': '食品识别',
  'Dish': '菜品',
  'Fridge contents': '冰箱食材',
  'Scan food contents': '识别图片里的食材',
  'One dish, ingredients and steps.': '识别一道菜、食材和做法。',
  'Read every food item in a fridge, pantry or ingredients photo.':
    '识别冰箱、储物柜或食材照片里的每一件食品。',
  'Drop in a food photo': '放入一张食品照片',
  'Fridge shelf, pantry or ingredients — we will list what we see.':
    '冰箱、储物柜或食材照片，我们会列出看到的内容。',

  /* fridge scan */
  'Check before saving': '保存前请核对',
  'Keep at least one item': '至少保留一件食材',
  'Save {n} item': '保存 {n} 件',
  'Save {n} items': '保存 {n} 件',
  'Choose a fridge photo': '选择冰箱照片',
  'Tap to replace photo': '点击更换照片',
  'Show us the shelf': '给我们看看这一层',
  'One clear photo of your fridge is enough. Labels help us read dates.':
    '一张清晰的冰箱照片就够，标签能帮我们读日期。',
  'Camera': '相机',
  'Read my fridge': '读取冰箱',
  'Open the door or use the light inside — avoid flash glare.':
    '打开冰箱门或用内部照明，避免闪光反光。',
  'One shelf per photo reads more accurately than the whole fridge.':
    '一次拍一层，比拍整个冰箱更准。',
  'Nothing is saved until you confirm the list below.': '确认下方清单前不会保存任何内容。',
  'Found {n} items': '找到 {n} 件食材',
  'Untick anything that is wrong, or fix the name and amount.':
    '勾掉不对的，或直接修改名称和数量。',
  'Keep {name}': '保留 {name}',
  'Item name': '食材名称',
  'Keep at least one item to save.': '至少保留一件食材才能保存。',
  'Checking the shelves': '正在查看冰箱',
  'Reading labels': '读取标签',
  'Counting quantities': '统计数量',
  'Estimating dates': '估算日期',

  /* settings */
  'Plan, recovery and legal': '套餐、找回与法律条款',
  'DishFilm account': 'DishFilm 账号',
  'Connecting to your studio…': '正在连接你的影棚…',
  'Active subscription': '订阅生效中',
  'Your plan': '当前套餐',
  'DishFilm Free': 'DishFilm 免费版',
  'Active until {date}.': '有效期至 {date}。',
  'Free includes 3 previews, 10 photo analyses and 10 fridge scans each month. Pro raises them to 60, 200 and 100.':
    '免费版每月 3 次预览、10 次照片识别、10 次冰箱扫描；专业版提升到 60、200 和 100 次。',
  'Upgrade to Pro': '升级专业版',
  'Restore purchases': '恢复购买',
  'Subscriptions are available in the iOS app only.': '订阅仅在 iOS 应用内提供。',
  'Recovery code': '找回码',
  'Move this account to another device': '把账号迁移到新设备',
  'Each code works once and is shown only once. Create a code before you change phones.':
    '每个找回码只能使用一次且只显示一次，换机前先创建。',
  'Tap and hold to copy': '长按复制',
  'Save this code somewhere safe. It replaces any earlier code and is shown only once.':
    '请妥善保存，它会替换旧码且只显示一次。',
  'Create a new code': '重新生成',
  'Create recovery code': '生成找回码',
  'Creating…': '生成中…',
  'Account restored on this device. Save the new recovery code below.':
    '账号已恢复到本机，请保存下方的新找回码。',
  'Enter the recovery code from your other device.': '输入另一台设备上的找回码。',
  'Restore on this device': '在本机恢复',
  'Use recovery code': '使用找回码',
  'Restoring…': '恢复中…',
  'Terms of Use': '使用条款',
  'Privacy Policy': '隐私政策',
  'App version': '应用版本',
  'Online update': '在线升级',
  'Checking…': '检查中…',
  'Restart to apply': '重启后生效',
  'Version': '版本',
  'Runtime': '运行版本',
  'embedded': '内置版本',
  'Update downloaded': '更新已下载',
  'Restart DishFilm to apply the latest update.': '重启 DishFilm 以应用最新更新。',
  'Restart now': '立即重启',
  'Could not restart.': '无法重启，请手动关闭再打开 App。',
  'You are up to date': '已是最新版本',
  'This build is the latest available.': '当前构建已是最新版本。',
  'Online updates are only available in the installed app.': '在线升级只在安装版 App 中可用。',
  'Could not check for updates. Try again later.': '检查更新失败，请稍后再试。',
  'Delete account': '删除账号',
  'Permanently deletes this account and all of its data. This cannot be undone. Your App Store subscription stays active until you cancel it in the App Store.':
    '永久删除此账号及其全部数据，无法撤销。App Store 订阅会保持有效，直到你在 App Store 中取消。',
  'Deleting…': '删除中…',
  'Delete my account': '删除我的账号',
  'Delete your account?': '删除账号？',
  'This permanently deletes your account, previews, fridge items, recovery code and usage history. Your App Store subscription is not cancelled; you can restore it later with Restore purchases.':
    '这会永久删除账号、预览、冰箱食材、找回码和使用记录。App Store 订阅不会自动取消，之后可用"恢复购买"找回。',
  'Made for small kitchens · Privacy': '为小厨房而生 · 隐私政策',
  'Language': '语言',
  'English': 'English',
  '简体中文': '简体中文',
  'Managing a subscription needs the DishFilm app installed from the App Store.':
    '管理订阅需要使用从 App Store 安装的 DishFilm。',
  'Could not open that link.': '无法打开该链接。',
  'Your account is still loading. Please try again in a moment.': '账号仍在加载，请稍后再试。',

  /* paywall (shared) */
  'Unlock the full studio': '解锁完整影棚',
  'Subscription active': '订阅生效中',
  'Cook more. Render more.': '多做菜，多出片。',
  'You are on Pro.': '你已是专业版。',
  'Everything in DishFilm, with room to experiment every single month.':
    'DishFilm 全部功能，每月都有充足的创作空间。',
  'Higher monthly limits are live on this account. Thank you for supporting the studio.':
    '更高额度已生效，感谢你支持这个小小影棚。',
  '60': '60',
  '200': '200',
  '100': '100',
  'video previews': '次视频预览',
  'photo analyses': '次照片识别',
  'fridge scans': '次冰箱扫描',
  'video previews a month': '次视频预览 / 月',
  'photo analyses a month': '次照片识别 / 月',
  'fridge scans a month': '次冰箱扫描 / 月',
  'Renews or expires on {date}.': '续费或到期于 {date}。',
  'Your Pro plan is active.': '你的专业版已生效。',
  'Loading App Store prices…': '正在加载 App Store 价格…',
  'Prices unavailable': '暂时无法获取价格',
  'The App Store did not return the subscription products. Check your connection and try again, or use Restore purchases if you already subscribed.':
    'App Store 没有返回订阅商品。请检查网络后重试；若已订阅，可点"恢复购买"。',
  'Try again': '重试',
  'BEST VALUE': '最超值',
  'Continue for {price}': '以 {price} 继续',
  'Opening App Store…': '正在打开 App Store…',
  'Unlock higher monthly limits for previews, photo analyses and fridge scans.':
    '解锁更高的视频预览、照片识别和冰箱扫描额度。',
  'You are on Pro': '已开通专业版',
  'Your subscription is active. Enjoy the higher limits.': '订阅已生效，享受更高额度吧。',
  'No purchases found': '未找到购买记录',
  'This Apple ID has no active DishFilm Pro subscription. If you subscribed with another Apple ID, sign in to that Apple ID in the App Store.':
    '此 Apple ID 没有生效中的 DishFilm 专业版订阅。若使用其他 Apple ID 购买，请在 App Store 切换到该账号。',
  'Purchases restored': '购买已恢复',
  'Your DishFilm Pro subscription is now active on this account.':
    'DishFilm 专业版已在此账号生效。',
  'Subscriptions are on iOS only': '订阅仅在 iOS 提供',
  'In-app subscriptions are currently available in the iOS app. On Android you can keep using the free plan and every feature works with the free monthly limits.':
    '目前仅 iOS 应用内提供订阅。Android 可继续使用免费版，所有功能都在免费额度内可用。',
  'Back': '返回',
  'Payment is charged to your Apple ID account at confirmation of purchase. The subscription renews automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel any time in Settings > Apple ID > Subscriptions. Prices are shown in your local currency by the App Store.':
    '付款将在确认购买时从你的 Apple ID 扣款。订阅会自动续期，除非在当前周期结束前至少 24 小时取消。可随时在"设置 > Apple ID > 订阅"中管理或取消。价格由 App Store 以本地货币显示。',
  'Preview mode': '预览模式',
  'Look around Free.': '先看看免费版。',
  'This build cannot open App Store purchases. Every other feature works normally on the free plan.':
    '当前版本无法打开 App Store 购买。其他功能都可正常使用免费版。',
  'Plan: {plan}': '套餐：{plan}',
  'Checking plan…': '正在检查套餐…',
  'What Pro unlocks': '专业版包含',
  "Why can't I subscribe here?": '为什么这里不能订阅？',
  'In-app purchases need DishFilm\u2019s own iOS build. Install the standalone build to buy, restore or manage a subscription. Any subscription you buy there also applies here.':
    '内购需要 DishFilm 的独立 iOS 版本。安装独立版后才能购买、恢复或管理订阅；在那里购买的订阅在这里同样生效。',

  /* errors / status */
  'You have used this month’s allowance. Upgrade to Pro for more.':
    '本月额度已用完，升级专业版可获得更多。',
  'That file is not a JPEG, PNG or WebP image.': '该文件不是 JPEG、PNG 或 WebP 图片。',
  'That photo is too large. Choose a smaller one.': '这张照片太大了，请选择小一些的。',
  'This item is not ready yet.': '这个内容还没准备好。',
  'Add some items to your fridge first.': '请先在冰箱里添加一些食材。',
  'Subscriptions are not available yet. Please try again later.':
    '订阅暂不可用，请稍后再试。',
  'That recovery code is not valid or has already been used.':
    '找回码无效或已被使用。',
  'This purchase belongs to a different DishFilm account. Sign in to the account that bought it.':
    '这笔购买属于其他 DishFilm 账号，请登录购买时的账号。',
  'This subscription is already linked to another DishFilm account.':
    '此订阅已绑定到其他 DishFilm 账号。',
  'Ready': '已就绪',
  'Rendering': '渲染中',
  'Queued': '排队中',
  'Failed': '失败',
  'Cancelled': '已取消',
  'Just now': '刚刚',
  '{n} min ago': '{n} 分钟前',
  'Yesterday': '昨天',
  '{n} days ago': '{n} 天前',
  'Cannot reach DishFilm': '无法连接 DishFilm',
  'Check that you are online, then try again. If you are on a VPN or a public Wi-Fi login page, turn it off first.':
    '请确认网络正常后重试。如果使用 VPN 或连了公共 Wi-Fi 登录页，请先关闭。',
  'Waking up the studio…': '正在唤醒影棚…',
  'Something went wrong. Please try again.': '出了点问题，请重试。',
  'The App Store could not verify this purchase. Please try Restore purchases.':
    'App Store 无法验证这笔购买，请尝试"恢复购买"。',
  'The App Store did not return a signed transaction. Please try again.':
    'App Store 未返回签名交易，请重试。',
  'We could not read this photo. Try again with better light.':
    '无法读取这张照片，换更好的光线再试。',
  'App language': '应用语言',
  'qty': '数量',
  'Opening…': '正在打开…',
  'Warm & natural': '温暖自然',
  'Modern studio': '现代影棚',
  'Hands only': '仅手部出镜',
  'Virtual chef': '虚拟主厨',
  'English (US)': '英语（美式）',
  'English (UK)': '英语（英式）',
  'US': '美制',
  'Metric': '公制',
  'Storyboard mode': '分镜模式',
  'Storyboard preview': '分镜预览',
  'Play preview': '播放预览',
  'Pause preview': '暂停预览',
  'Demo storyboard. No AI video was generated.': '演示分镜，未生成 AI 视频。',
  'Production script': '制作脚本',
  'Generated from the recipe steps by a template, not by an AI director.':
    '根据菜谱步骤用模板拼出的脚本，并非 AI 导演撰写。',
  'Written by the director model before rendering.': '由导演模型在渲染前撰写。',
  'Template': '模板',
  'AI script': 'AI 脚本',
  'Video prompt': '视频提示词',
  'Show full prompt': '展开完整提示词',
  'Show less': '收起',
  'Scene {index}': '镜头 {index}',
  'On-screen caption: {text}': '屏幕字幕：{text}',
  'Style: {notes}': '风格：{notes}',
  'No video file was rendered. This is the storyboard only.': '没有生成视频文件，这里只有分镜。',
  'Video file rendered.': '已生成视频文件。',
  'Loading video…': '正在加载视频…',
  'Video could not play': '视频无法播放',
  'Check your connection and try again.': '请检查网络后重试。',
  '1 month': '1 个月',
  '1 year': '1 年',
  'Retry': '重试',
  'This usually takes a few seconds.': '通常只需几秒钟。',
  'Rendering keeps going in the background.': '渲染会在后台继续。',
  'subscription period': '订阅周期',
  '{minutes} min · {servings} servings': '{minutes} 分钟 · {servings} 人份',
  'meat': '肉类',
  'g': '克',
  'ml': '毫升',
  'oz': '盎司',
  'fl oz': '液量盎司',
  'whole': '整个',
  'clove': '瓣',
  'piece': '块',
  'slice': '片',
  'tbsp': '汤匙',
  'tsp': '茶匙',
  'sprig': '枝',
  'pinch': '撮',
  'seafood': '海鲜',
  'dairy': '乳制品',
  'produce': '蔬果',
  'egg': '蛋类',
  'condiment': '调味品',
  'grain': '主食谷物',
  'leftover': '剩菜',
  'other': '其他',
  '5-minute AI film': '5 分钟 AI 美食片',
  'Chef on camera': '厨师出镜',
  'Your dish, directed like cinema.': '把一道菜，拍成电影。',
  'One photo. A real chef, a written recipe and a five-minute cooking film in Chinese or English.':
    '一张照片。真实厨师出镜、完整菜谱，以及中英双语的 5 分钟美食片。',
  'Watch a sample film': '观看样片',
  'Real chef': '真实厨师',
  'Not a slideshow': '不是幻灯片',
  'Two full versions': '双语完整版',
  '5 minutes': '5 分钟',
  'Step by step': '分步讲解',
  '60 films a month': '每月 60 部影片',
  'Both languages': '中英双语',
  'No watermark': '无水印',
  'Unlock DishFilm Pro': '解锁 DishFilm Pro',
  'Films are generated, not stock footage. Sample shown for reference.':
    '影片由 AI 生成，并非素材拼接。样片仅供预览。',
  'Sample film': '样片',
  'AI film': 'AI 影片',
  'Loading film…': '正在加载影片…',
  'Play film': '播放影片',
  'Make my own film': '制作我的影片',
  '5 min recipe': '5 分钟菜谱',
  'Street-style steak tacos': '街头风牛排塔可',
  'Made with DishFilm': '由 DishFilm 制作',
  'The full studio, unlocked.': '完整影棚，一次解锁。',
  'More films, both languages, no watermark — for less than one takeaway.':
    '更多影片、中英双语、无水印——比一份外卖还便宜。',
  'Enough for a new dish every day.': '足够每天做一道新菜。',
  'Chinese + English': '中文 + 英文',
  'Two full versions of every film.': '每部影片都有双语完整版。',
  'A real host explains each step.': '真实主厨讲解每一步。',
  'Clean, cinema-ready exports.': '干净、可直接分享的成片。',
  'Cancel anytime': '随时取消',
  'Private by default': '默认保护隐私',
  'Real generated films': '真实生成影片',
  'Sideload build': '侧载版本',
  'This build has no App Store connection. If the server allows demo grants, you can unlock Pro for 30 days to test the full experience.':
    '此版本未连接 App Store。如果服务器允许演示授权，可解锁 30 天 Pro 体验完整功能。',
  'Unlock Pro for 30 days': '解锁 30 天 Pro',
  'Unlocking…': '正在解锁…',
  'Pro unlocked': 'Pro 已解锁',
  'This device now has 30 days of Pro. Enjoy the studio.': '此设备已获得 30 天 Pro，尽情使用影棚吧。',
  'Why can’t I buy here?': '为什么这里不能购买？',
  'In-app purchases need DishFilm’s own signed iOS build. Install the standalone build to buy or restore a subscription. Any subscription you buy there also applies here.':
    '内购需要 DishFilm 自己的已签名 iOS 安装包。请安装独立版本购买或恢复订阅。在那里购买的订阅也会在此生效。',
  'Yearly': '按年',
  'Monthly': '按月',
  'Save 35% · best value': '省 35% · 最超值',
  '/ year': '/ 年',
  '/ month': '/ 月',
  'Your studio is unlocked': '你的影棚已解锁',
  'Higher limits are active on this account. Manage billing from the iOS app or Settings.':
    '此账号已启用更高额度。可在 iOS App 或设置中管理账单。',
  'Back to studio': '返回影棚',
  'Subscriptions are tied to your DishFilm account and can be restored on a new device.':
    '订阅绑定 DishFilm 账号，可在新设备上恢复。',
  'Sample film shown. Your own render replaces it when a video provider is connected.':
    '当前展示样片。接入视频模型后，这里会替换为你自己的成片。',
};

/** Marks UI that depends on the demo/storyboard-only backend. */
export const DEMO_NOTE = 'Demo storyboard. No AI video was generated.';
