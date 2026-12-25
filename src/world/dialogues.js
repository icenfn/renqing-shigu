/**
 * 对话内容：每个 NPC 一棵树 + 通用路人对话。
 * 节点结构：
 *   text      NPC 说的话（支持 <em> 高亮 / <nar> 旁白）
 *   options   [{ text, tone, minShigu, reply, fx, next, memory, flag, quest, requireFlag, blockFlag }]
 * fx: { rel, shigu, mood, money, renqing, heat } 数值可正可负
 */

const T = {
  ke: '客气', shi: '世故', hua: '圆滑', ying: '强硬', zhen: '真诚',
}

// ---------- 通用功能节点（所有主要 NPC 都会挂载） ----------
function commonNodes(suffix, who) {
  return {
    ['chat' + suffix]: {
      text: who.chats[0],
      options: [
        { text: '「最近怎么样？」', tone: 'ke', reply: who.chats[1], fx: { rel: 2, mood: 1 }, next: 'chat2' + suffix },
        { text: '「改天请你吃饭。」', tone: 'shi', minShigu: 15, reply: who.chats[2], fx: { rel: 3, renqing: 2 } },
        { text: '「不聊了，忙。」', tone: 'ying', reply: '「行吧，你忙。」', fx: { rel: -3, mood: -1 } },
        { text: '（告辞）', tone: null, next: null },
      ],
    },
    ['chat2' + suffix]: {
      text: who.chats[3],
      options: [
        { text: '「你这么一说我就懂了。」', tone: 'shi', reply: '「懂了就好，懂了就好。」', fx: { rel: 2, shigu: 1 } },
        { text: '「其实我觉得吧……」', tone: 'hua', minShigu: 25, reply: who.chats[4], fx: { rel: 1, shigu: 2, mood: 1 } },
        { text: '（笑笑不说话）', tone: 'zhen', reply: '「你这孩子，就是话少。」', fx: { rel: 1, mood: 2 } },
      ],
    },
  }
}

// ---------- 主要 NPC 对话树 ----------
export const TREES = {
  // ========== 王姐 ==========
  wangjie: {
    start: {
      text: '「来啦？坐。」王姐头也没抬，<em>「先说三件事：加班不谈钱，谈钱伤感情；周末团建自愿，但名单我看得到；最后——」</em>她抬头，「你知道咱们部门谁说了算吧？」',
      options: [
        { text: '「您说了算，王姐。」', tone: 'shi', reply: '「哎，这孩子会说话。坐这边。」她难得笑了。<nar>王姐对你的第一印象不错。</nar>', fx: { rel: 8, shigu: 2, mood: -1 }, memory: '入职时报对了领导的名字', next: 'c1_teach' },
        { text: '「制度上应该是李总……」', tone: 'zhen', reply: '王姐盯着你看了三秒，笑了：「新人，挺敢说。」<nar>这笑没到眼睛里。</nar>', fx: { rel: -4, mood: -2 }, memory: '第一天就纠正了领导', next: 'c1_teach' },
        { text: '「我……我不太懂这些。」', tone: 'zhen', reply: '「不懂就学。」王姐把一沓文件推给你，「年轻人，先把这些看了。」', fx: { rel: 0, mood: -1 }, memory: '入职时很老实', next: 'c1_teach' },
        { text: '「那要看工资卡谁说了算。」', tone: 'hua', minShigu: 20, reply: '办公室安静了一秒，然后王姐笑出了声：「行啊，新人里终于有个活人。」<nar>有点冒险，但王姐吃这一套。</nar>', fx: { rel: 10, shigu: 3, mood: 2 }, memory: '第一天就把王姐逗笑了', next: 'c1_teach' },
      ],
    },
    c1_teach: {
      text: '「新人要懂事。这个月周总要来谈合作，接待的事……」她看了眼旁边的小周，「<em>小周最近忙</em>。你，跟我跑一趟。」',
      options: [
        { text: '「没问题，交给我。」', tone: 'ke', reply: '「行，去吧。事情办好了，转正的事我好说话。」', fx: { rel: 4, renqing: 1 }, quest: 'next' },
        { text: '「能问问预算是多少吗？」', tone: 'shi', minShigu: 10, reply: '「问得好。」王姐难得认真，「一天两千，超了你自己看着办。」<nar>你学会了第一课：先问预算。</nar>', fx: { rel: 5, shigu: 2 }, quest: 'next' },
        { text: '「为什么是我？」', tone: 'ying', reply: '「为什么？」王姐笑了，「因为别人都懂为什么。」', fx: { rel: -5, mood: -2 }, quest: 'next' },
      ],
    },
    c2_report: {
      text: '「人送到了？礼物送了？」王姐翻着本子，头也不抬。你把经过说了一遍。',
      options: [
        { text: '「都办妥了，还多聊了几句他女儿的学校。」', tone: 'shi', minShigu: 18, reply: '王姐终于抬头看了你一眼：<em>「行，这次算你过了。」</em>', fx: { rel: 12, shigu: 2, mood: 3 }, memory: '接待周总办得漂亮', quest: 'next' },
        { text: '「办完了。花了 260，发票在这。」', tone: 'zhen', reply: '「……嗯。」她顿了顿，「下回这种事，别提钱。」', fx: { rel: 3, mood: -1 }, memory: '办事扎实但太实在', quest: 'next' },
        { text: '「那个周总有点难搞，我尽力了。」', tone: 'ke', reply: '「难搞才找你。容易的事要你干嘛？」', fx: { rel: 1, mood: -1 }, quest: 'next' },
      ],
    },
    c5_final: {
      text: '「最后一件事。」王姐关上门，「项目要裁一个人，小陈和另一个，只能留一个。<em>你说话，我听着。</em>」',
      options: [
        { text: '「留小陈。他做的活最多。」', tone: 'zhen', reply: '王姐看了你很久：「……你这个人，账算得清，心是热的。行。」<nar>小陈留下来了。他永远不知道谁救了他。</nar>', fx: { rel: 6, mood: 6, renqing: 3 }, memory: '为实习生说了话', flag: 'stayed_true', quest: 'next' },
        { text: '「从项目角度，我建议留更稳的那个。」', tone: 'shi', minShigu: 30, reply: '「成熟。」王姐点点头，「这次的季度奖，有你一份。」', fx: { rel: 8, money: 2000, shigu: 3, mood: -3 }, memory: '关键时刻很职业', quest: 'next' },
        { text: '「我不掺和这种事。」', tone: 'ying', reply: '「不掺和？」王姐冷笑，「那你在这个项目里，也就这样了。」', fx: { rel: -10, mood: -4 }, memory: '关键时刻装聋作哑', quest: 'next' },
        { text: '「要不……裁我吧，我想出去单干。」', tone: 'hua', minShigu: 35, reply: '办公室静了很久。王姐突然笑了：「行啊。拿去。」她撕下一页便签写了个电话，「这是我大学同学，做投资的。就说王姐介绍的。」<nar>你走出办公室，手心全是汗。</nar>', fx: { rel: 4, mood: 8, renqing: 5 }, memory: '辞职去闯，王姐给引荐', flag: 'stayed_true', quest: 'next' },
      ],
    },
  },

  // ========== 小陈 ==========
  xiaochen: {
    start: {
      text: '「学长好！」小陈弹了起来，椅子差点翻了，「我叫陈默，默默的默，大家叫我小陈。有、有什么需要随时喊我！打印在二楼，报销找小周姐，吃饭——」他掰着手指，「食堂三楼麻辣烫别吃。」',
      options: [
        { text: '「谢谢，记下了。中午一起？」', tone: 'ke', reply: '小陈眼睛一下亮了：「好！我带路！三楼的糖醋排骨是我们组的私藏！」', fx: { rel: 6, mood: 2 }, memory: '入职第一天就请他吃了饭', next: 'xiao_chat' },
        { text: '「忙你的吧，我随便看看。」', tone: 'ke', reply: '「好、好的！」他坐回去，又忍不住偷偷看你', fx: { rel: 1 }, next: 'xiao_chat' },
        { text: '「打印这种事，以后你自己想办法。」', tone: 'ying', reply: '小陈愣住，赶紧低头：「对不起，是我多嘴。」', fx: { rel: -8, mood: -2 }, next: 'xiao_chat' },
        { text: '「默默的默……你名字挺特别。」', tone: 'hua', minShigu: 15, reply: '「是吧！」他挠头笑，「我爸说做人要低调。结果我在公司存在感最低。」', fx: { rel: 4, shigu: 1, mood: 1 }, memory: '记住了他的名字', next: 'xiao_chat' },
      ],
    },
    xiao_chat: {
      text: '「学长，问你个事……」小陈搓着手，「王姐今晚让改方案，可我这边实在——<em>没事没事，我能行</em>，我就是随口一说。」',
      options: [
        { text: '「我帮你分担一半。」', tone: 'zhen', reply: '「真的吗？！」小陈差点跳起来，「学长你是好人！我请你喝一个月奶茶！」', fx: { rel: 10, mood: 3, renqing: -2 }, memory: '帮他扛过一次加班', quest: 'next' },
        { text: '「教你个办法：先交七成，明早交全的。中间留缓冲。」', tone: 'shi', minShigu: 20, reply: '小陈瞪大眼睛：「还能这样？！」他掏出手机备忘录疯狂记，「学长你等等，我把这写下来……」', fx: { rel: 6, shigu: 3 }, memory: '教了他职场第一课', quest: 'next' },
        { text: '「加班是常态，习惯就好。」', tone: 'shi', reply: '「哦……哦。好的。」他低下头，声音小了', fx: { rel: -3, mood: -1 }, quest: 'next' },
        { text: '「挺住，我当年也是这么熬的。」', tone: 'ying', reply: '「……嗯。」<nar>他没再说话。年轻人需要的是办法，不是回忆。</nar>', fx: { rel: -2, mood: -1 } },
      ],
    },
  },

  // ========== 周总 ==========
  zhouzong: {
    start: {
      text: '酒店行政酒廊，周总转着杯子，没看你：「王总派你来的？<em>你们这项目，我为什么投？</em>三分钟，说不上来我就回房了。」',
      options: [
        { text: '「数据都在这儿，您过目。」', tone: 'shi', reply: '他扫了两眼：「料是齐的。但我看过的 PPT 比你吃过的米多。」', fx: { rel: 2 }, next: 'zhou2' },
        { text: '「我不跟您谈项目，先问问周叔叔的身体。」', tone: 'hua', minShigu: 25, reply: '周总转杯子的手停了：「……你怎么知道我腰的事？」', fx: { rel: 8, shigu: 2, mood: 1 }, memory: '提前打听了他的腰伤', next: 'zhou2' },
        { text: '「说实话，我也觉得这项目悬。」', tone: 'zhen', reply: '周总第一次正眼看你：「哦？说说。」', fx: { rel: 5, mood: 1 }, next: 'zhou2' },
        { text: '「您投我们，稳赚。」', tone: 'ying', reply: '「稳赚？」他笑了，「上一个说稳赚的，现在还欠我一顿饭。」', fx: { rel: -4 }, next: 'zhou2' },
      ],
    },
    zhou2: {
      text: '「这样吧，」周总放下杯子，「明天你们王总过来，我给个态度。<em>你表现不错，年轻人有前途。</em>」他顿了顿，「有空常联系。加个微信。」',
      options: [
        { text: '「您太客气了，是您给机会。」', tone: 'shi', minShigu: 15, reply: '「会说话。」他扫码，「不过别光会说。」', fx: { rel: 6, shigu: 2 }, memory: '接待得体，加了微信', quest: 'next' },
        { text: '「周总，我爸也姓周。」', tone: 'hua', reply: '「……年轻人，套路太老。」但他的嘴角翘了一下', fx: { rel: 2, mood: 1 }, memory: '试图套近乎，被看穿', quest: 'next' },
        { text: '「那明天我给您留靠窗的位子。」', tone: 'ke', reply: '「有心了。」', fx: { rel: 4 }, quest: 'next' },
      ],
    },
  },

  // ========== 老刘（便利店/保安，卖礼物） ==========
  liulao: {
    start: {
      text: '老刘从柜台后抬起头：「小伙子，买烟？还是——」他压低声音，「<em>送礼？</em>」',
      options: [
        { text: '「送领导，两千块以内，拿得出手不扎眼。」', tone: 'shi', minShigu: 15, reply: '老刘来了精神，从货架深处拖出一盒茶叶：「这茶，八百，包装像三千的。领导转手送人也不掉价。」', fx: { money: -800, rel: 5, shigu: 3 }, gift: true, quest: 'next', memory: '帮你挑了份体面的礼' },
        { text: '「随便推荐个便宜的。」', tone: 'ke', reply: '老刘递过来一箱牛奶：「就这个吧，实在。」<nar>……送这个去见周总，恐怕不太行。</nar>', fx: { money: -88, rel: 1 }, gift: true, quest: 'next', memory: '买了箱牛奶当礼物' },
        { text: '「不买了，看看。」', tone: 'zhen', reply: '「行，随便看。」老刘继续刷手机', fx: {} },
        { text: '「叔叔，这小区是不是有个大领导住？」', tone: 'hua', minShigu: 10, reply: '老刘警觉地看了你一眼：「你打听这个干嘛？」<nar>他没再说话。</nar>', fx: { rel: -2 } },
      ],
    },
  },

  // ========== 老赵 ==========
  laozhao: {
    start: {
      text: '「来了老弟！」老赵一把揽住你肩膀，力道大得像推销，「今晚这局<em>重要</em>——李主任，审批科，你哥我求了他半年的事，今晚就看你的了！」',
      options: [
        { text: '「哥你放心，我给你撑住场面。」', tone: 'ying', minShigu: 10, reply: '「好兄弟！」老赵用力拍你后背，「就冲这句话，今晚锅底我请！」', fx: { rel: 6, mood: 1, renqing: 2 }, next: 'zhao2' },
        { text: '「李主任喜欢什么话题，先跟我透透。」', tone: 'shi', minShigu: 20, reply: '老赵一愣：「还是你细。」他凑近，「老头子好这口：别人认真听他讲茶。」', fx: { rel: 8, shigu: 3, renqing: 1 }, memory: '饭局前做足了功课', next: 'zhao2' },
        { text: '「我不太会喝酒……」', tone: 'ke', reply: '「不会喝没关系！」老赵大手一挥，「会说话就行！来来来人齐了！」', fx: { rel: 2 }, next: 'zhao2' },
        { text: '「这忙我帮不了，我地位太低。」', tone: 'zhen', reply: '老赵的笑容僵了一下：「老弟，你这就见外了。」<nar>他转身招呼别人去了。</nar>', fx: { rel: -10, mood: -2 } },
      ],
    },
    zhao2: {
      text: '包间里烟雾缭绕。李主任慢悠悠地烫着杯子，没怎么说话。老赵讲了个段子，冷场了。<nar>所有人的眼睛都若有若无地飘向你。</nar>',
      options: [
        { text: '「李主任，听说您懂茶？这泡是什么来头？」', tone: 'shi', minShigu: 25, reply: '李主任眼睛亮了：「小伙子懂点？」他放下杯子，讲了二十分钟。<nar>饭局的气氛活了。</nar>', fx: { rel: 8, shigu: 3, mood: 2, renqing: 2 }, memory: '在饭局上救了场', quest: 'next' },
        { text: '「主任，我敬您，我先干为敬。」', tone: 'ke', reply: '李主任抿了一口：「年轻人实在。」<nar>你脸很红，但气氛热起来了。</nar>', fx: { rel: 5, mood: -3, renqing: 1 }, memory: '敬酒时很实在', quest: 'next' },
        { text: '「赵哥刚才那段子，我也听过一个类似的！」', tone: 'hua', minShigu: 15, reply: '你把段子翻新讲了一遍，全桌笑了。李主任也笑了，但没看你。', fx: { rel: 3, mood: 1 }, quest: 'next' },
        { text: '（低头吃饭，不接话）', tone: 'zhen', reply: '饭局在尴尬中继续。老赵的脸越来越黑。<nar>这顿饭，白吃了。</nar>', fx: { rel: -6, mood: -3 } },
      ],
    },
  },

  // ========== 李主任 ==========
  lidr: {
    start: {
      text: '李主任的办公室像半个茶馆。他指指对面的椅子：「坐。」然后继续看报。<nar>你等了很久。这可能就是考验。</nar>',
      options: [
        { text: '（安静等着，看他泡完这壶茶）', tone: 'ke', reply: '终于，他放下报纸：「小伙子坐得住。不错。比上一个强，上一个看了三次手机。」', fx: { rel: 8, mood: -1, renqing: 1 }, next: 'li2' },
        { text: '「主任，上次饭局您讲的那款茶，我找了找。」', tone: 'shi', minShigu: 25, reply: '李主任抬眼：「哦？找着了？」他接过你递上的茶饼，端详半天，「有心了。」', fx: { rel: 10, renqing: 2, money: -300 }, memory: '送到了他心坎上的茶', next: 'li2' },
        { text: '「主任，我那事……」', tone: 'ying', reply: '「急什么。」李主任翻了页报纸，「你的事，<em>在研究</em>。」', fx: { rel: -5, mood: -2 }, next: 'li2' },
        { text: '「主任，我直说了，我们项目等着批文。」', tone: 'zhen', reply: '他放下报纸，第一次正眼看你：「年轻人，直来直去，好。但规矩就是规矩——材料齐了，自然会走。」', fx: { rel: 2, mood: -1 }, next: 'li2' },
      ],
    },
    li2: {
      text: '「这样，」李主任给你续了茶，「你回去，把<em>附件三</em>重新交一份。上次格式错了。」<nar>他没提附件三在哪儿。这就是考验。</nar>',
      options: [
        { text: '「明白，我回去就改，改好发您邮箱。」', tone: 'ke', reply: '「嗯。」他挥挥手，「慢走。」<nar>你走出办公楼，长出一口气。</nar>', fx: { rel: 4, shigu: 2 }, quest: 'next', memory: '态度端正，让他有了好感' },
        { text: '「附件三……您这儿有样本吗？我怕再错。」', tone: 'shi', minShigu: 15, reply: '李主任笑了：「会问。」他从抽屉里拿出一沓，「照这个来。」<nar>别人求了三个月的模板，你一句话就拿到了。</nar>', fx: { rel: 6, shigu: 3, renqing: 2 }, quest: 'next', memory: '拿到了传说中的模板' },
        { text: '「为什么当时不早说格式错了？」', tone: 'ying', reply: '李主任的脸沉下来：「年轻人的规矩，家里没教吗？」', fx: { rel: -8, mood: -2 }, quest: 'next', memory: '当面顶撞了他' },
      ],
    },
  },

  // ========== 强哥 ==========
  qiangge: {
    start: {
      text: 'KTV 的包间里酒气熏天。强哥踩着茶几站在你面前：「你就是大鹏兄弟？<em>他砸了我的屏，还敢跑。</em>」他指指身后碎了一地的大屏幕，「这个，八万。」',
      options: [
        { text: '「多少钱我认。但他今晚喝多了，我先赔，明天让他上门赔罪。」', tone: 'shi', minShigu: 25, reply: '强哥盯着你看了十秒，突然笑了：「<em>有种。</em>有担当。」他跳下茶几，「八万太夸张——屏幕三千二。请我们喝酒就行。」', fx: { money: -3200, rel: 10, heat: -5, mood: -2 }, memory: '替兄弟扛了事，强哥服了', quest: 'next' },
        { text: '「赵哥的人。」你报了老赵的名字。', tone: 'hua', minShigu: 20, reply: '强哥皱眉：「老赵？」他掏出电话……打完，脸色缓下来：「行，看赵哥面子。但酒你们得喝。」', fx: { rel: 4, renqing: -3, mood: -1 }, memory: '借了老赵的势', quest: 'next' },
        { text: '「凭什么？酒是他自己卖给你们喝的吗？」', tone: 'ying', reply: '包间瞬间安静。强哥捏响了指关节：「小子，你再说一遍？」<nar>气氛剑拔弩张。</nar>', fx: { heat: 15, mood: 2, rel: -5 }, next: 'qiang_fight' },
        { text: '「多少钱？我现在转你。」', tone: 'ke', reply: '「八万。」强哥伸出手，「少一分，你兄弟今晚走不出这个门。」', fx: { money: -3000, rel: 2, mood: -3 }, memory: '花钱消灾', quest: 'next' },
      ],
    },
    qiang_fight: {
      text: '你盯着强哥。他也盯着你。<nar>包间里安静得能听见冰块化掉的声音。</nar>',
      options: [
        { text: '（深吸一口气，把话咽回去）「哥，是我兄弟不对。我道歉。」', tone: 'shi', minShigu: 20, reply: '强哥的拳头松开了：「……早这么说不就完了。滚吧，下次注意点。」', fx: { heat: -8, rel: 2, mood: -2 }, quest: 'next', memory: '该低头时低了头' },
        { text: '（不退）「屏幕三千二，我赔。但八万，你这是抢劫。」', tone: 'ying', reply: '「好！好啊！」强哥撕开领口，「今天我教教你规矩！」<nar>场面彻底失控，第二天整个城市都在传。</nar>', fx: { heat: 30, mood: 5, rel: -15 }, quest: 'next', memory: '和强哥当众翻脸' },
        { text: '「这样，屏我赔，酒我请，以后您场子的事就是我的事。」', tone: 'hua', minShigu: 30, reply: '强哥愣住，随即大笑：「你这小子，比我会来事！」他搂住你脖子，「以后星光KTV，你随便进！」', fx: { money: -1500, rel: 12, renqing: 3, mood: 2 }, memory: '用话术和强哥称了兄弟', quest: 'next' },
      ],
    },
  },

  // ========== 林小姐（相亲） ==========
  linxiaojie: {
    start: {
      text: '半日咖啡的落地窗边。她放下菜单，直接开口：「王姐说你挺靠谱。<em>先说好，我不婚内用钱、不跟父母住、周末要留给自己。</em>你可以介意，但现在介意比以后介意便宜。」',
      options: [
        { text: '「都合理。我也有一条：不查手机，不装忙。」', tone: 'zhen', reply: '她愣了一下，第一次露出笑：「行，第一关过了。」<nar>真诚是最大的杀器。</nar>', fx: { rel: 12, mood: 4 }, next: 'lin2' },
        { text: '「你这条件……在相亲市场很抢手吧。」', tone: 'hua', minShigu: 20, reply: '她面无表情地喝了口水：「这句话，我今晚听了三遍。你是第四遍。」', fx: { rel: -6, mood: -2 }, next: 'lin2' },
        { text: '「周末留给自己……那工作日呢？」', tone: 'shi', minShigu: 15, reply: '「工作日加班可以，但要告诉我。」她翻了个白眼，「上一个人，失联式加班。」', fx: { rel: 3, shigu: 1 }, next: 'lin2' },
        { text: '「我月薪不算高，但我 房贷车贷都没有。」', tone: 'ke', reply: '「谁问你这个了？」她皱眉，「王姐说你老实，果然。」<nar>她似乎有点失望。</nar>', fx: { rel: -2, mood: -1 }, next: 'lin2' },
      ],
    },
    lin2: {
      text: '「最后一件事，」她搅着咖啡，「如果我三十岁还没遇到合适的，我就一个人过。你呢？<em>你想过什么样的人生？</em>」',
      options: [
        { text: '「想过。白天做事，晚上回家，周末发呆。偶尔和朋友喝一杯。」', tone: 'zhen', reply: '她安静了几秒：「……这是今晚第一句像人话的话。」她笑了，「加个微信吧，下次不叫相亲，叫吃饭。」', fx: { rel: 15, mood: 6 }, memory: '相亲成了，约了下一次', flag: 'date_ok', quest: 'next' },
        { text: '「先立业再成家，别的以后再说。」', tone: 'shi', reply: '「标准答案。」她合上菜单，「王姐还有别的介绍吗？」<nar>谈话结束了。</nar>', fx: { rel: -4, mood: -2 }, quest: 'next' },
        { text: '「没想过。走一步看一步呗。」', tone: 'ke', reply: '「……行吧。」她看了眼手机，「我等下还有事。」', fx: { rel: -8, mood: -1 }, quest: 'next' },
        { text: '「要不……我们试试处一处？」', tone: 'hua', minShigu: 30, reply: '她盯着你，突然笑了：「急什么？饭还没上。」<nar>话没说死，就是机会。</nar>', fx: { rel: 6, shigu: 2, mood: 2 }, memory: '相亲聊出了可能性', quest: 'next' },
      ],
    },
  },

  // ========== 张阿姨 ==========
  zhangayi: {
    start: {
      text: '「小伙子来啦！」张阿姨麻利地翻着串，「老规矩？<em>多放辣不要香菜</em>——哎不对，你是小周他们公司的，你爱吃那个烤面筋！」',
      options: [
        { text: '「阿姨你记性真好，来十串面筋！」', tone: 'ke', reply: '「那必须的！」她多抓了两串，「送你的，跟阿姨客气啥！」', fx: { money: -15, rel: 3, mood: 3 }, next: 'zhang2' },
        { text: '「阿姨，最近街上有什么新鲜事？」', tone: 'shi', minShigu: 10, reply: '她左右看看，压低声音：「东边那个楼盘，老板跑了！工人堵门呢！你做事啊，离那家公司远点。」', fx: { rel: 4, shigu: 2 }, next: 'zhang2' },
        { text: '「阿姨你这串烤糊了。」', tone: 'ying', reply: '「糊了？」她一把夺回去，「糊的部分给阿姨吃！」<nar>其实那串没糊。她在逗你。</nar>', fx: { rel: 2, mood: 1 }, next: 'zhang2' },
        { text: '「不了，赶时间。」', tone: 'ying', reply: '「哎行行行，忙你的。」她的热情降了两度', fx: { rel: -2 }, next: 'zhang2' },
      ],
    },
    zhang2: {
      text: '「小伙子，阿姨跟你说句掏心窝的。」她把烤串递给你，「<em>在这城市混，别光低头干活。</em>你看看你们公司那几个，活干得最多的小陈，年终奖还没有会说话的多。」',
      options: [
        { text: '「阿姨，您这话我得记下来。」', tone: 'zhen', reply: '「记啥记，吃串！」她笑了，「常来，阿姨给你多放辣。」', fx: { rel: 5, mood: 4, shigu: 2 }, memory: '成了夜市摊的常客' },
        { text: '「他不傻，他就是在攒本事。」', tone: 'ke', reply: '「那也行！」张阿姨点头，「能扛事的娃，饿不死。」', fx: { rel: 2, mood: 2 } },
        { text: '「所以我也学着点，该表现就表现。」', tone: 'shi', reply: '「这就对了！」她一拍大腿，「阿姨最喜欢的就是懂事的孩子！」', fx: { rel: 3, shigu: 2 } },
      ],
    },
  },

  // ========== 阿May / 大鹏 / 马哥 / 小周 / 跳舞阿姨 / 小雨 / 小卖部大爷等 ==========
  dapeng: {
    start: {
      text: '「兄弟！」大鹏勾住你脖子，酒气扑面，「跟你说，我这工程款要回来了！八十万！<em>兄弟带你发财</em>——投资个烧烤店怎么样？」',
      options: [
        { text: '「先别急，钱到手先算算成本。」', tone: 'shi', minShigu: 15, reply: '「你看你，跟个会计似的。」他摆手，但眼睛亮了，「……不过你说得对，我找人算算。」', fx: { rel: 4, shigu: 2 }, memory: '劝他冷静理财' },
        { text: '「投！兄弟信你！」', tone: 'ying', reply: '「够意思！！」他嚎了一嗓子，「这钱放你那儿！」<nar>……你知道这钱多半要打水漂，但他高兴。</nar>', fx: { money: -20000, rel: 15, mood: 2, renqing: -3 }, memory: '投了他的烧烤店' },
        { text: '「我最近手头也紧……」', tone: 'zhen', reply: '「嗨，没事没事！」他反而拍了拍你，「缺钱跟我说！」<nar>大鹏这人，朋友没钱他先垫。</nar>', fx: { rel: 6, mood: 1 }, memory: '拒绝了他但保留了兄弟情' },
        { text: '「上次借你的三千，什么时候还？」', tone: 'ying', reply: '他打了个酒嗝，眼神飘忽：「……下个月，下个月一定。」<nar>这已经是第六个「下个月」。</nar>', fx: { rel: -8, mood: -1, money: 3000 } },
      ],
    },
  },
  amay: {
    start: {
      text: '阿May举着手机在自拍：「诶——你也在这家店？<em>我抖音 three 万粉</em>，回头给你拍个探店……算了，你看起来不太想红。」',
      options: [
        { text: '「不想。我就想安安静静喝杯咖啡。」', tone: 'zhen', reply: '她放下手机，认真看你三秒：「你知道吗，你是我今天遇到的第一个正常人。」', fx: { rel: 8, mood: 3 }, memory: '不想红，只想安静' },
        { text: '「拍吧，正好帮我公司打个广告。」', tone: 'shi', minShigu: 15, reply: '「哦——你是来谈业务的。」她把手机收起来，语气冷了半度', fx: { rel: 1, shigu: 1 } },
        { text: '「三万粉也算粉？」', tone: 'ying', reply: '「……」她深吸一口气，「你说得对。你走吧。」', fx: { rel: -10, mood: -2 } },
        { text: '「你拍的视频，运镜挺稳的。」', tone: 'hua', minShigu: 20, reply: '「你懂运镜？！」她眼睛一亮，「难得难得！现在还有人注意这个！」', fx: { rel: 5, mood: 2 }, memory: '夸到了点子上' },
      ],
    },
  },
  mayi: {
    start: {
      text: '马哥的单子快超时了，他小跑着过来：「哥们，帮个忙——<em>电梯排队二十分钟</em>，你帮我拿下这单，我给你带明天早饭！」',
      options: [
        { text: '「给，哪个楼？」', tone: 'ke', reply: '「够意思！」他把保温箱塞给你，「12 楼 1203，就说骑手到了！」', fx: { rel: 6, renqing: 1, mood: 1 }, memory: '帮他送过外卖' },
        { text: '「我得走了，不好意思。」', tone: 'ke', reply: '「行吧行吧！」他跑了两步又回头，「明天早餐别点我家了啊！」<nar>玩笑话，但他记性一般。</nar>', fx: { rel: -2 } },
        { text: '「超时是你自己的事。」', tone: 'ying', reply: '「……」他没说话，转身跑进电梯。<nar>第二天你的外卖迟到了四十分钟。</nar>', fx: { rel: -8, mood: -1 } },
        { text: '「跑腿费二十。」', tone: 'shi', minShigu: 25, reply: '「还来这套？」他笑着掏手机转你，「行，二十就二十，兄弟明算账！」', fx: { money: 20, rel: 4, shigu: 1 } },
      ],
    },
  },
  xiaozhou: {
    start: {
      text: '小周把一叠文件抱在胸前，左右看了看，压低声音：「<em>王姐今天心情不好</em>，她早上和总监吵架了。你现在进去，最好别提项目的事。」',
      options: [
        { text: '「谢谢提醒，你人真好。」', tone: 'ke', reply: '她脸红了：「我就是……随口一说。你快去吧。」', fx: { rel: 5, mood: 1 }, memory: '提醒过你王姐的情绪' },
        { text: '「她跟总监为什么吵？」', tone: 'shi', minShigu: 20, reply: '小周咬咬嘴唇：「……裁员名单的事。你别说是我说的！」', fx: { rel: 2, shigu: 2 }, memory: '泄露了裁员的风声' },
        { text: '「知道了，让开。」', tone: 'ying', reply: '她默默往边上挪了一步，抱紧了文件', fx: { rel: -4 } },
      ],
    },
  },
  ayi: {
    start: {
      text: '音响震天。阿姨按下暂停：「小伙子，<em>借过</em>，我们要开始《最炫民族风》了。」她上下打量你，「你站这儿半天了，有心事？」',
      options: [
        { text: '「阿姨，我在想接下来的人生怎么走。」', tone: 'zhen', reply: '她关小了音响，认真听完：「傻孩子，人生哪有想明白的？都是走着走着，路就出来了。」', fx: { rel: 6, mood: 6 }, memory: '在公园听她聊了人生', quest: 'next' },
        { text: '「你们的舞跳得真整齐。」', tone: 'ke', reply: '「那是！」她得意地一抬下巴，「我们队去年拿过区里二等奖！」', fx: { rel: 3, mood: 2 }, quest: 'next' },
        { text: '「能小点声吗，太吵了。」', tone: 'ying', reply: '她瞪着你：「小伙子，这是公共场合！」<nar>音乐反而更大声了。</nar>', fx: { rel: -6, mood: -1 }, quest: 'next' },
        { text: '（默默走开）', tone: 'zhen', fx: {}, reply: null },
      ],
    },
  },
  xiaoyu: {
    start: {
      text: '夜市角落，小姑娘守着一桶花，头都不敢抬：「同、同学……要买花吗？玫瑰二十，向日葵十五……」',
      options: [
        { text: '「向日葵来一束，送人的。」', tone: 'ke', reply: '她眼睛亮了，挑花挑得特别认真：「这束最好……送给谁都会开心的！」', fx: { money: -15, rel: 5, mood: 3 }, memory: '照顾过她的生意', flag: 'has_flower' },
        { text: '「这花能养多久？」', tone: 'shi', minShigu: 10, reply: '「向日葵一周，玫瑰五天！」她如数家珍，「要是蔫了可以拿回来，我给你换！」', fx: { rel: 3, shigu: 1 } },
        { text: '「夜市摆摊，城管不管吗？」', tone: 'ying', reply: '她吓得脸色发白：「我、我有证的……」', fx: { rel: -8, mood: -2 } },
        { text: '（摇头走开）', tone: 'zhen', fx: {}, reply: null },
      ],
    },
  },
}

// ---------- 通用路人对话 ----------
export const AMBIENT_TREES = [
  {
    text: '「借过借过——哎，不好意思，撞到你了。」',
    options: [
      { text: '「没事没事。」', tone: 'ke', reply: '「谢谢理解！」他匆匆走了', fx: { mood: 1 } },
      { text: '「走路看着点！」', tone: 'ying', reply: '「对不起对不起……」', fx: { heat: 2, mood: -1 } },
    ],
  },
  {
    text: '「兄弟，问个路——这个地铁口进站是从那边吗？」',
    options: [
      { text: '「对，往前走左拐。」', tone: 'ke', reply: '「谢了兄弟！」', fx: { mood: 1, rel: 0 } },
      { text: '「不知道，我也不是本地人。」', tone: 'ke', reply: '「哦哦，那没事。」', fx: {} },
      { text: '「自己看地图啊。」', tone: 'ying', reply: '「……行吧。」', fx: { heat: 1 } },
    ],
  },
  {
    text: '「小伙子/姑娘，手机借我打个电话呗，我手机没电了，家里出事了……」',
    options: [
      { text: '「打吧。」', tone: 'ke', reply: '「哎谢谢谢谢！」他拨了个号，说了两句就还你，「谢谢啊，好人！」', fx: { mood: 2, renqing: 1 } },
      { text: '「我帮你打，号码多少？」', tone: 'shi', minShigu: 15, reply: '「不用不用，我自己来……」他犹豫了一下，还是接了过去。', fx: { shigu: 2, mood: 1 } },
      { text: '（摇头走开）', tone: 'ying', reply: '他叹了口气，走向下一个人。', fx: { mood: -1 } },
    ],
  },
  {
    text: '「哎，你是那个……上次在火锅店见过的吧？」',
    options: [
      { text: '「对对，好眼力！」', tone: 'hua', minShigu: 10, reply: '「我说呢！这城市说大不大，说小不小。」', fx: { rel: 2, shigu: 1, mood: 1 } },
      { text: '「认错人了吧。」', tone: 'ke', reply: '「哦，那抱歉抱歉。」', fx: {} },
    ],
  },
  {
    text: '「你说这房价，什么时候能降啊……」',
    options: [
      { text: '「降是不降了，先活着吧。」', tone: 'zhen', reply: '「哎，你说得太对了。」你们并肩沉默了一会儿', fx: { mood: 1 } },
      { text: '「早买早享受，晚买享折扣。」', tone: 'hua', minShigu: 15, reply: '「你这话说得，跟中介似的。」他笑了', fx: { shigu: 1, mood: 1 } },
      { text: '「赶紧买，明天就涨。」', tone: 'hua', minShigu: 25, reply: '「你不会是中介吧？！」', fx: { mood: 2, shigu: 1 } },
    ],
  },
]

// 主要 NPC 的日常闲聊（非任务时间）
export const IDLE_CHATS = {
  wangjie: ['「方案我看了，比上周强。继续保持。」', '「小周说你最近挺积极？我心里有数。」', '「记住：在我这儿，态度比能力先到。」', '「客户是上帝，上帝说的话，你先想想再信。」', '「你要是每个项目都这么上心，我何愁。」'],
  xiaochen: ['「学长！今天的会议纪要我都整理好了！」', '「我昨晚又学到两点……不过值得！」', '「食堂三楼，新出的酸菜鱼，贼好吃！」', '「王姐今天心情好像不错！」'],
  laozhao: ['「老弟！来了就是缘分，坐下吃点？」', '「你哥我这店，二十年了，靠的就是回头客。」', '「有事说话，别跟哥客气。」'],
  lidr: ['「你的事，在研究。」', '「年轻人，急不得。」', '「茶要慢慢泡，事要慢慢办。」'],
  zhouzong: ['「this quarter 的数据，我看还行。」', '「年轻人，保持 touch。」', '「机会是留给有 prepare 的人的。」'],
  qiangge: ['「来都来了，唱两个？」', '「在星光KTV，没有我摆不平的事。」', '「规矩懂吧？懂就好。」'],
  zhangayi: ['「小伙子，吃了吗？」', '「今晚串新鲜，来点？」', '「这城市啊，就夜市最有烟火气。」'],
  liulao: ['「进来登记一下……哦，不是找人的啊，那没事。」', '「这小区，我闭着眼都能走。」', '「小伙子，天冷加衣。」'],
  dapeng: ['「兄弟！晚上有空没？喝点？」', '「我这工程，下个月绝对回款！」', '「有事你说，咱俩谁跟谁！」'],
  amay: ['「家人们，今天又是元气满满的一天！」', '「诶，你上镜肯定好看，信我。」', '「这家店的拿铁，绝了。」'],
  mayi: ['「让让让让——兄弟借过！」', '「超时一单扣五十，你说我容易吗。」', '「哥们，骑慢点安全，但骑快点吃饭。」'],
  xiaozhou: ['「王姐在开会，您等等？」', '「这周排期都满了……」', '「有事您说，我记下来。」'],
  ayi: ['「一二三四，二二三四！」', '「小伙子会跳舞吗？」', '「音乐一响，什么烦恼都没了。」'],
  xiaoyu: ['「同学，买花吗……」', '「今天卖出去三束了！」', '「向日葵，朝着太阳长的。」'],
  linxiaojie: ['「又是你？……行吧，坐。」', '「图纸改到第八版了，甲方还说没感觉。」', '「下次别让王姐安排了，我们自己约。」'],
}

export function idleChatFor(npc) {
  const pool = IDLE_CHATS[npc.id] || ['「忙啊？」', '「今天风挺大。」', '「先这样，回聊。」']
  return pool[npc.talkCount % pool.length]
}

export { T }
