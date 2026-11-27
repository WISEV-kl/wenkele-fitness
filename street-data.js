/**
 * [INPUT]: exercise-catalog.md（114动作全集）/ methodology.md（科学方法学）
 * [OUTPUT]: 全局 WenKeleStreetData —— 街健动作数据 + E-S分级 + 核心技能阶梯/指导
 * [POS]: 街健进阶系统数据层；动作真源来自调研，不自行编造
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const WenKeleStreetData = {
  LEVELS: [
    { key: 'E', name: '起步', desc: '零基础退阶动作' },
    { key: 'D', name: '基础', desc: '力量地基' },
    { key: 'C', name: '稳固', desc: '力量基础扎实' },
    { key: 'B', name: '初技', desc: '第一个街健技能' },
    { key: 'A', name: '进阶', desc: '高阶静态与单侧' },
    { key: 'S', name: '传说', desc: '街健天花板' }
  ],
  CATS: { push: '推系', pull: '拉系', core: '核心', balance: '倒立平衡', legs: '腿系', fullbody: '全身/爆发' },
  ALL: [
    { n: '墙壁俯卧撑 Wall push-up', lv: 'E', cat: 'push', kind: '动态' },
    { n: '上斜俯卧撑 Incline push-up', lv: 'E', cat: 'push', kind: '动态' },
    { n: '跪姿俯卧撑 Knee push-up', lv: 'E', cat: 'push', kind: '动态' },
    { n: '凳上臂屈伸 Bench dip', lv: 'E', cat: 'push', kind: '动态' },
    { n: '标准俯卧撑 Push-up', lv: 'D', cat: 'push', kind: '动态' },
    { n: '下斜俯卧撑 Decline push-up', lv: 'D', cat: 'push', kind: '动态' },
    { n: '窄距俯卧撑 Close-grip push-up', lv: 'D', cat: 'push', kind: '动态' },
    { n: '双杠臂屈伸 Parallel bar dip', lv: 'D', cat: 'push', kind: '动态' },
    { n: '钻石俯卧撑 Diamond push-up', lv: 'C', cat: 'push', kind: '动态' },
    { n: '尖撑俯卧撑 Pike push-up', lv: 'C', cat: 'push', kind: '动态' },
    { n: '虎弯俯卧撑 Tiger bend push-up', lv: 'C', cat: 'push', kind: '动态' },
    { n: '弓箭手俯卧撑 Archer push-up', lv: 'B', cat: 'push', kind: '动态' },
    { n: '伪挺身俯卧撑 Pseudo planche push-up', lv: 'B', cat: 'push', kind: '静态+动态' },
    { n: '挺身倾斜 Planche lean', lv: 'B', cat: 'push', kind: '静态' },
    { n: '团身俄挺 Tuck planche', lv: 'A', cat: 'push', kind: '静态' },
    { n: 'advanced 团身俄挺 Advanced tuck planche', lv: 'A', cat: 'push', kind: '静态' },
    { n: '分腿俄挺 Straddle planche', lv: 'S', cat: 'push', kind: '静态' },
    { n: '完整俄挺 Full planche', lv: 'S', cat: 'push', kind: '静态' },
    { n: '俄挺俯卧撑 Planche push-up', lv: 'S', cat: 'push', kind: '动态' },
    { n: '单臂俯卧撑 One-arm push-up', lv: 'S', cat: 'push', kind: '动态' },
    { n: '腰间俯卧撑 Waist push-up', lv: 'A', cat: 'push', kind: '动态' },
    { n: '拍手俯卧撑 Clap push-up', lv: 'A', cat: 'push', kind: '动态' },
    { n: '超级侠客俯卧撑 Supermans/degree push-up', lv: 'S', cat: 'push', kind: '动态' },
    { n: '倒立撑 Handstand push-up', lv: 'A', cat: 'push', kind: '动态' },
    { n: '自由倒立撑 Freestanding HSPU', lv: 'S', cat: 'push', kind: '动态' },
    { n: '派克俯卧撑（垫高）Elevated pike push-up', lv: 'B', cat: 'push', kind: '动态' },
    { n: '悬垂 Dead hang', lv: 'E', cat: 'pull', kind: '静态' },
    { n: '肩胛引体 Scapular pull-up', lv: 'E', cat: 'pull', kind: '动态' },
    { n: '斜身划船 Inverted/Australian row', lv: 'E', cat: 'pull', kind: '动态' },
    { n: '辅助引体 Assisted pull-up（弹力带/椅）', lv: 'E', cat: 'pull', kind: '动态' },
    { n: '离心引体 Negative pull-up', lv: 'D', cat: 'pull', kind: '动态' },
    { n: '标准引体 Pull-up', lv: 'D', cat: 'pull', kind: '动态' },
    { n: '反握引体 Chin-up', lv: 'D', cat: 'pull', kind: '动态' },
    { n: '宽距引体 Wide-grip pull-up', lv: 'C', cat: 'pull', kind: '动态' },
    { n: '颈后引体 Behind-neck pull-up', lv: 'C', cat: 'pull', kind: '动态' },
    { n: '弓箭手引体 Archer pull-up', lv: 'B', cat: 'pull', kind: '动态' },
    { n: '打字机引体 Typewriter pull-up', lv: 'A', cat: 'pull', kind: '动态' },
    { n: '单臂引体 One-arm pull-up', lv: 'S', cat: 'pull', kind: '动态' },
    { n: '快速双力臂 Muscle-up（kipping）', lv: 'B', cat: 'pull', kind: '动态' },
    { n: '慢速双力臂 Slow muscle-up（五大神技）', lv: 'A', cat: 'pull', kind: '动态' },
    { n: '吊环双力臂 Ring muscle-up', lv: 'A', cat: 'pull', kind: '动态' },
    { n: '单臂双力臂 One-arm muscle-up', lv: 'S', cat: 'pull', kind: '动态' },
    { n: '引体上杠 Bar pullover', lv: 'B', cat: 'pull', kind: '动态' },
    { n: '团身前水平 Tuck front lever', lv: 'A', cat: 'pull', kind: '静态' },
    { n: '高级团身前水平 Advanced tuck front lever', lv: 'A', cat: 'pull', kind: '静态' },
    { n: '单腿前水平 One-leg front lever', lv: 'A', cat: 'pull', kind: '静态' },
    { n: '分腿前水平 Straddle front lever', lv: 'A', cat: 'pull', kind: '静态' },
    { n: '完整前水平 Full front lever（五大神技）', lv: 'A', cat: 'pull', kind: '静态' },
    { n: '单手前水平 One-arm front lever', lv: 'S', cat: 'pull', kind: '静态' },
    { n: '前水平引体 Front lever pull-up / row', lv: 'A', cat: 'pull', kind: '动态' },
    { n: '冰淇淋 maker Ice cream maker', lv: 'A', cat: 'pull', kind: '动态' },
    { n: '团身后水平 Tuck back lever', lv: 'B', cat: 'pull', kind: '静态' },
    { n: '完整后水平 Back lever', lv: 'A', cat: 'pull', kind: '静态' },
    { n: '皮肤猫 Skin the cat', lv: 'B', cat: 'pull', kind: '动态' },
    { n: '吊环十字 Iron cross', lv: 'S', cat: 'pull', kind: '静态' },
    { n: '维多利亚十字 Victorian cross', lv: 'S', cat: 'pull', kind: '静态' },
    { n: '垂直上攀 Rope climb', lv: 'A', cat: 'pull', kind: '动态' },
    { n: '死虫 Dead bug', lv: 'E', cat: 'core', kind: '动态' },
    { n: '平板支撑 Plank', lv: 'E', cat: 'core', kind: '静态' },
    { n: '侧平板 Side plank', lv: 'E', cat: 'core', kind: '静态' },
    { n: '屈膝平板 Knee plank', lv: 'E', cat: 'core', kind: '静态' },
    { n: '卷腹 Crunch', lv: 'E', cat: 'core', kind: '动态' },
    { n: '仰卧举腿 Lying leg raise', lv: 'E', cat: 'core', kind: '动态' },
    { n: '空心保持 Hollow hold', lv: 'D', cat: 'core', kind: '静态' },
    { n: '悬垂举腿 Hanging knee raise', lv: 'D', cat: 'core', kind: '动态' },
    { n: '悬垂直腿举 Hanging leg raise', lv: 'C', cat: 'core', kind: '动态' },
    { n: '俄式转体 Russian twist', lv: 'D', cat: 'core', kind: '动态' },
    { n: '团身 L-sit Tuck L-sit', lv: 'C', cat: 'core', kind: '静态' },
    { n: '单腿 L-sit One-leg L-sit', lv: 'B', cat: 'core', kind: '静态' },
    { n: '完整 L-sit Full L-sit', lv: 'B', cat: 'core', kind: '静态' },
    { n: 'V-sit', lv: 'A', cat: 'core', kind: '静态' },
    { n: '龙旗 Dragon flag', lv: 'A', cat: 'core', kind: '动态' },
    { n: '顺风旗/人体旗帜 Human flag（五大神技）', lv: 'A', cat: 'core', kind: '静态' },
    { n: '抓旗 Clutch flag', lv: 'A', cat: 'core', kind: '静态' },
    { n: 'Manna', lv: 'S', cat: 'core', kind: '静态' },
    { n: '风挡雨刷 Windshield wipers', lv: 'A', cat: 'core', kind: '动态' },
    { n: '弓步 Lunge', lv: 'E', cat: 'core', kind: '动态' },
    { n: '下犬式 Downward dog', lv: 'E', cat: 'balance', kind: '静态' },
    { n: '靠墙静蹲 Wall sit', lv: 'E', cat: 'balance', kind: '静态' },
    { n: '乌鸦式 Crow pose / Frog stand', lv: 'D', cat: 'balance', kind: '静态' },
    { n: '头倒立 Headstand', lv: 'C', cat: 'balance', kind: '静态' },
    { n: '靠墙倒立 Wall handstand', lv: 'C', cat: 'balance', kind: '静态' },
    { n: '靠墙行走 Handstand wall walk', lv: 'B', cat: 'balance', kind: '动态' },
    { n: '自由倒立 Freestanding handstand', lv: 'A', cat: 'balance', kind: '静态' },
    { n: '倒立行走 Hand walking', lv: 'A', cat: 'balance', kind: '动态' },
    { n: '单手倒立 One-arm handstand', lv: 'S', cat: 'balance', kind: '静态' },
    { n: '倒立转体 Handstand pirouette', lv: 'S', cat: 'balance', kind: '动态' },
    { n: '肘撑 Elbow lever', lv: 'B', cat: 'balance', kind: '静态' },
    { n: '侧撑 Side lever', lv: 'A', cat: 'balance', kind: '静态' },
    { n: '起立 Kip-up', lv: 'A', cat: 'balance', kind: '动态' },
    { n: '徒手深蹲 Bodyweight squat', lv: 'E', cat: 'legs', kind: '动态' },
    { n: '箱式深蹲 Box squat', lv: 'E', cat: 'legs', kind: '动态' },
    { n: '保加利亚分腿蹲 Bulgarian split squat', lv: 'D', cat: 'legs', kind: '动态' },
    { n: '哥萨克蹲 Cossack squat', lv: 'C', cat: 'legs', kind: '动态' },
    { n: '手枪蹲 Pistol squat', lv: 'B', cat: 'legs', kind: '动态' },
    { n: '虾式蹲 Shrimp squat', lv: 'A', cat: 'legs', kind: '动态' },
    { n: '龙蹲 Dragon squat', lv: 'S', cat: 'legs', kind: '动态' },
    { n: '西西蹲 Sissy squat', lv: 'A', cat: 'legs', kind: '动态' },
    { n: '反向北欧挺 Reverse Nordic curl', lv: 'A', cat: 'legs', kind: '动态' },
    { n: '北欧挺 Nordic hamstring curl', lv: 'A', cat: 'legs', kind: '动态' },
    { n: '臀桥 Glute bridge', lv: 'E', cat: 'legs', kind: '动态' },
    { n: '单腿臀桥 Single-leg glute bridge', lv: 'D', cat: 'legs', kind: '动态' },
    { n: '提踵 Calf raise', lv: 'E', cat: 'legs', kind: '动态' },
    { n: '印度深蹲 Hindu squat', lv: 'D', cat: 'legs', kind: '动态' },
    { n: '跳跃深蹲 Jump squat', lv: 'C', cat: 'legs', kind: '动态（爆发）' },
    { n: '开合跳 Jumping jack', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '波比跳 Burpee', lv: 'D', cat: 'fullbody', kind: '动态' },
    { n: '登山跑 Mountain climber', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '熊爬 Bear crawl', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '英寸虫 Inchworm', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '跳绳 Jump rope', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '俯身早安 Good morning', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '登阶 Step-up', lv: 'E', cat: 'fullbody', kind: '动态' },
    { n: '跳箱 Box jump', lv: 'C', cat: 'fullbody', kind: '动态（爆发）' },
  ],

  // ---- 核心技能详细数据（来自 methodology.md，有出处，不自行编造）----
  // 每项：前置条件 prereq / 阶梯 steps（含达标标准）/ 6段指导 guide
  // guide 六段：prep 准备 / start 起始 / motion 过程 / breath 呼吸 / errors 常见错误 / unlock 达标
  SKILLS: {
    'front-lever': {
      name: '前水平', en: 'Front Lever', level: 'A', cat: 'pull', god: true,
      prereq: '标准引体 12+（赛普健身/Gymnase Tips）、空心保持扎实、建议先会顺风旗（北京极限运动协会）',
      src: 'GXMMAT / The Workout Mag / APEX Fitness 交叉印证',
      steps: [
        { n: '悬垂+肩胛激活', std: '3组×10次', tip: '直臂、肩胛下沉后收' },
        { n: '倒悬', std: '3组×15秒', tip: '身体竖直倒立，控制离心' },
        { n: '团身前水平', std: '3组×10-15秒', tip: '膝靠胸、背略圆、髋与肩齐' },
        { n: '高级团身(背平膝90°)', std: '3组×10秒', tip: '背部放平，膝成90度' },
        { n: '单腿前水平', std: '3组×8秒/侧', tip: '一腿伸直，髋不歪' },
        { n: '分腿前水平', std: '3组×5-8秒', tip: '双腿分开伸直，两侧保持水平' },
        { n: '完整前水平', std: '3组×3-5秒；3秒干净即解锁', tip: '直臂、髋不塌、肩不耸、身体一条线' }
      ],
      guide: {
        prep: '单杠；训练前 5 分钟手腕绕环、肩部绕环、髋打开、踝摆动（Fitness Guides）。前置引体 12+。',
        start: '正握单杠与肩同宽，从悬垂起：直臂、肩胛下沉后收（active hang）。',
        motion: '收膝成团身，用背阔肌把杠"向下拉向髋"，身体向后旋至躯干与地面平行；髋保持与肩齐。',
        breath: '全程稳定呼吸，保持核心收紧，不要憋气。',
        errors: '屈肘（退回更简单阶）；髋低于肩（核心先撑不住，加龙旗或退阶）；耸肩；每天练到力竭（肘肌腱需48-72h恢复）。',
        unlock: '当前阶保持 10-15 秒且动作干净（直臂/髋不塌/肩不耸）→ 下一阶；完整版 3 秒干净即解锁。'
      }
    },
    planche: {
      name: '俄式挺身（俄挺）', en: 'Planche', level: 'S', cat: 'push', god: true,
      prereq: '标准俯卧撑 20-30 + 臂屈伸 10-15 + 空心保持 30-60 秒 + 手腕准备 2-4 周（GainStrong）；中文来源：腰间俯卧撑10+',
      src: 'Calisthenics eXperience 8阶段 / GainStrong / 北京极限运动协会',
      steps: [
        { n: '挺身倾斜 Planche lean', std: '保持 30 秒', tip: '肩超过腕，臂锁直，核心收紧' },
        { n: '团身俄挺', std: '保持 10 秒', tip: '膝靠胸，重心前移' },
        { n: '高级团身俄挺', std: '保持 10 秒', tip: '最大坎：这是杠杆几何问题非纯力量，需专门练' },
        { n: '弹力带辅助(中)', std: '保持 10 秒', tip: '用带子减轻负荷，保持姿态' },
        { n: '分腿俄挺', std: '保持 5 秒', tip: '双腿分开伸直，肩前倾' },
        { n: '半展开俄挺', std: '保持 5 秒', tip: '介于分腿与并腿之间' },
        { n: '轻弹力带辅助', std: '保持 5 秒', tip: '几乎完整姿态' },
        { n: '完整俄挺', std: '3 秒干净即解锁', tip: '身体全程水平、直臂、肩胛前引下沉' }
      ],
      guide: {
        prep: '**手腕准备不可跳过**：每日手腕绕环、手腕俯卧撑、手指伸展，正式训练前先做 2-4 周（GainStrong）。器械难度：吊环俄挺>地面>支架。',
        start: '俯卧撑位，双手略宽于肩，肩向前推过手腕，全身绷直。',
        motion: '肩胛充分前引+下沉，重心前移，腿向后伸直抬起，保持身体水平。',
        breath: '稳定呼吸，核心全程绷紧防止髋下落。',
        errors: '强行解锁伤腕伤肘（五大神技最难最易伤）；团身→高级团身是最大坎，别硬冲；每周3-4次×20-30分钟，不要天天练。',
        unlock: '每阶达到规定保持秒数（lean 30秒/团身10秒/分腿5秒）且姿态干净→下一阶；完整版 3 秒干净即解锁。'
      }
    },
    'muscle-up': {
      name: '双力臂（含慢双）', en: 'Muscle-up', level: 'A/B', cat: 'pull', god: true,
      prereq: '标准引体 12 次（快速双力臂）/ 先会快速双力臂+强臂力（慢双，不搭腕才算标准）——赛普健身/北京极限运动协会；Gymnase Tips：引体10+臂屈伸8+',
      src: '赛普健身 / Gymnase Tips / 北京极限运动协会',
      steps: [
        { n: '高引体(胸触杠→胸骨触杠)', std: '3组×8', tip: '爆发拉高' },
        { n: '弹力带辅助爆发引体', std: '3组×5', tip: '减少负荷练爆发' },
        { n: '离心双力臂', std: '3组×3(慢放)', tip: '跳到顶端，缓慢下降' },
        { n: '摆动双力臂(kipping)', std: '3组×5', tip: '较易的过渡（CrossFit式）' },
        { n: '假握严格双力臂', std: '3组×3', tip: '建立假握' },
        { n: '严格双力臂', std: '3组×3', tip: '无摆动、全控制' },
        { n: '慢速双力臂(慢双)', std: '完整控制过杠不搭腕', tip: '五大神技，最难' }
      ],
      guide: {
        prep: '单杠；前置引体12+臂屈伸；肩腕充分热身。',
        start: '悬垂起，正握或假握（慢双不搭腕）。',
        motion: '爆发上拉至胸部过杠，手腕翻转过杠过渡到支撑，推起至臂伸直。',
        breath: '发力时呼气，控制时吸气。',
        errors: '"鸡翅膀"（一肘先翻）——左右不对称；失去假握；爆发拉高不足（过渡阶段是失败高发点，胸到杠水平）。',
        unlock: '严格双力臂 3×3 干净 → 挑战慢双；慢双完整不搭腕过杠 → 解锁。'
      }
    },
    'human-flag': {
      name: '顺风旗（人体旗帜）', en: 'Human Flag', level: 'A', cat: 'core', god: true,
      prereq: '引体15 + 臂屈伸20 + 俯卧撑30（北京极限运动协会）；力量门槛五大神技最低、技巧性最高',
      src: '北京市极限运动协会 / 360百科 / 赛普健身',
      steps: [
        { n: '侧平板支撑', std: '3组×30秒', tip: '建立侧链力量' },
        { n: '抓旗握法练习', std: '3组×20秒', tip: '上手拉、下手推的握力' },
        { n: '团身顺风旗', std: '3组×10秒', tip: '缩短杠杆' },
        { n: '单腿顺风旗', std: '3组×8秒/侧', tip: '逐步伸腿' },
        { n: '完整顺风旗', std: '3组×5秒；两侧对称', tip: '身体如旗水平定住' }
      ],
      guide: {
        prep: '肋木架或竖杆；引体15/臂屈伸20/俯卧撑30的前置；握力腕力重点热身。',
        start: '双手一上一下握杆，上手拉、下手推，身体悬空。',
        motion: '侧腹收紧，双脚离地向上抬至身体与地面平行，像旗子一样定住。',
        breath: '核心收紧，稳定呼吸。',
        errors: '只练一侧导致肌肉不平衡——**左右两侧都要练**（赛普健身强调）；身体下沉=侧腹力量不足。',
        unlock: '完整顺风旗保持 5 秒且两侧对称 → 解锁。'
      }
    },
    'one-arm-pullup': {
      name: '单臂引体', en: 'One-arm Pull-up', level: 'S', cat: 'pull', god: true,
      prereq: '标准双手引体 20+（赛普健身/北京极限运动协会）；体重影响大，体重轻进步快',
      src: '赛普健身 / 北京极限运动协会 / Cali-Biotech',
      steps: [
        { n: '双手引体20+', std: '严格、悬垂起、全幅度', tip: 'Cali-Biotech：20+为精英耐力' },
        { n: '负重引体', std: '+25%体重×3', tip: '建立单臂所需绝对力量' },
        { n: '偏重引体(单侧多出力)', std: '3组×5/侧', tip: '逐步转移负荷' },
        { n: '单臂离心引体', std: '3组×3(慢放5秒)', tip: '离心桥梁' },
        { n: '辅助单臂引体', std: '3组×3', tip: '弹力带或另一手轻扶' },
        { n: '标准单臂引体', std: '1次干净即解锁', tip: '不借力、全幅度' }
      ],
      guide: {
        prep: '单杠；双手引体20+是硬门槛；肩肘腕充分热身。',
        start: '单手正握单杠，身体悬垂。',
        motion: '用背阔肌和手臂发力拉起，下巴过杠，全程不借身体摆动。',
        breath: '发力呼气，下降吸制。',
        errors: '借力甩动（不算标准）；体重过大者需更大耐心；一个单引强度≈双手引体25次（教练共识）。',
        unlock: '标准单臂引体 1 次、不借力全幅度 → 解锁。'
      }
    }
  },

  // 解锁时间预估（来自 Calitracker / Gymnase Tips 调研，群体估计非个人预测）
  // ⚠️ 个体差异大（体重/杠杆/训练史/恢复），来源见 evidence/EVIDENCE.md 使用规则
  TIMELINE: {
    'front-lever': { fromStart: '6–18 个月', perStep: '约 4–10 周/阶', src: 'Calitracker / Gymnase Tips', note: '需 10+ 引体打底；从达标前置起算' },
    planche: { fromStart: '18 个月–4 年', perStep: '约 8–20 周/阶', src: 'Calitracker / Calisthenics eXperience', note: '团身→高级团身是最大坎；腕部准备 2–4 周' },
    'muscle-up': { fromStart: '3–9 个月', perStep: '约 3–6 周/阶', src: 'Calitracker / Gymnase Tips', note: '需 10 引体 + 8 臂屈伸；过渡阶段失败率高' },
    'human-flag': { fromStart: '2–6 个月', perStep: '约 3–6 周/阶', src: '北京极限运动协会 / 教练共识', note: '力量门槛最低、技巧性最高；两侧都要练' },
    'one-arm-pullup': { fromStart: '1–2 年', perStep: '约 8–16 周/阶', src: '赛普健身 / 教练共识', note: '需 20 引体打底；体重影响极大' }
  },

  // 通用 6 段指导模板（非核心技能动作用，结构来自 methodology.md）
  guideTemplate(name, level, cat) {
    const lvName = { E: '起步', D: '基础', C: '稳固', B: '初技', A: '进阶', S: '传说' }[level] || level;
    return {
      prep: `${name} 属 ${lvName} 级。训练前 5 分钟热身：手腕绕环、肩部绕环、髋打开、踝摆动（Fitness Guides）。`,
      start: '起始姿势：关节中立位、核心收紧，按动作标准就位。',
      motion: '动作过程：全程控制幅度，避免借力代偿；次数类标准 3组×8，静态类保持 10-15 秒（Calitracker/GXMMAT）。',
      breath: '发力时呼气、还原时吸气，保持稳定节奏。',
      errors: '最后 2 次前动作变形=当前对你太难，退回更简单变式（Meridian）；动作变形即留级，不强上。',
      unlock: '达标解锁：3组×8 干净次数 / 保持 10-15 秒 → 下一阶。'
    };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetData;
