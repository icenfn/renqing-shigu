/**
 * 剧情：五个章节，一场饭局，一次站队。
 * 每个章节 = 若干步骤（目标），步骤由对话节点推进。
 */

export const CHAPTERS = [
  {
    id: 'c1',
    title: '入职第一天',
    desc: '今天是你到「宏远传媒」报到的日子。王姐在国贸大厦等你。',
    steps: [
      { id: 'c1s1', text: '去国贸大厦找王姐报到', hint: '跟着地图标记走', target: 'office', npc: 'wangjie' },
      { id: 'c1s2', text: '和小陈打个招呼，混个脸熟', hint: '实习生是办公室里最好说话的人', target: 'office', npc: 'xiaochen' },
    ],
  },
  {
    id: 'c2',
    title: '周总要来',
    desc: '王姐把接待投资人的活交给了你——办好了是能力，办砸了是态度。',
    steps: [
      { id: 'c2s1', text: '去云栖酒店探周总的口风', target: 'hotel', npc: 'zhouzong' },
      { id: 'c2s2', text: '去邻里便利备一份像样的伴手礼', target: 'store', npc: 'liulao' },
      { id: 'c2s3', text: '把礼物送到，回办公室向王姐汇报', target: 'office', npc: 'wangjie' },
    ],
  },
  {
    id: 'c3',
    title: '一场饭局',
    desc: '老赵说带你去见李主任，「就是吃个便饭」。你知道，天下没有便饭。',
    steps: [
      { id: 'c3s1', text: '去老灶火锅赴局', target: 'hotpot', npc: 'laozhao' },
      { id: 'c3s2', text: '在饭局上让李主任记住你', target: 'tea', npc: 'lidr' },
    ],
  },
  {
    id: 'c4',
    title: '夜里的麻烦',
    desc: '大鹏在星光KTV喝多了，跟人起了冲突。强哥的电话打到你这里。',
    steps: [
      { id: 'c4s1', text: '去星光KTV摆平这件事', target: 'ktv', npc: 'qiangge' },
    ],
  },
  {
    id: 'c5',
    title: '相亲，以及自己的事',
    desc: '王姐介绍的相亲对象在半日咖啡等你。而你自己心里那点念头，也该想想了。',
    steps: [
      { id: 'c5s1', text: '去半日咖啡见林小姐', target: 'cafe', npc: 'linxiaojie' },
      { id: 'c5s2', text: '去江边公园，想清楚自己要什么', target: 'park', npc: 'ayi' },
      { id: 'c5s3', text: '回办公室，做最后的决定', target: 'office', npc: 'wangjie' },
    ],
  },
]

// 结局评定
export function judgeEnding(S) {
  const { renqing, shigu, mood, money, heat, rel } = S
  const avgRel = Object.values(rel).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(rel).length)
  const score = Math.round(renqing * 1.2 + shigu * 1.4 + mood * 0.8 + Math.min(money / 100, 60) + avgRel * 0.9 - heat * 0.6)

  if (S.flags.stayed_true && mood >= 55) {
    return {
      title: '你成了自己',
      text: '你没有选哪一边，你选了自己的节奏。项目黄了又起，朋友散了又聚。这座城市很大，但你在里面有了自己的位置——不是别人给的，是自己走出来的。王姐后来在酒桌上说：「这孩子，轴，但轴得让人放心。」',
      good: true,
    }
  }
  if (shigu >= 62 && renqing >= 45 && heat < 45) {
    return {
      title: '你成了圈子里的人',
      text: '饭局上有你的座位，群里有人@你，李主任的茶杯你递得恰到好处。你学会了在合适的时候说合适的话——有时连自己都分不清哪句是真的。工资涨了，电话多了，深夜回家的路上，你偶尔会想起入职第一天那个说「我不太懂这些」的自己。',
      good: true,
    }
  }
  if (renqing >= 60 && avgRel >= 30) {
    return {
      title: '你成了大家的人',
      text: '老赵的火锅店给你留着位子，张阿姨烤串总多送两串，小陈遇到事第一个打给你电话。你没升职，也没发财，但这座城市记住了你的好。人情这东西，欠着欠着，就成了一辈子。',
      good: true,
    }
  }
  if (heat >= 60) {
    return {
      title: '你成了新闻里的人',
      text: '那晚的事闹得太大，强哥的面子、你的脾气，都上了同城热搜。现在饭局没人叫你——不是讨厌你，是怕你。你倒清净了，只是有时候深夜想吃口热乎的，发现夜市摊都没人跟你打招呼了。',
      good: false,
    }
  }
  if (mood <= 30) {
    return {
      title: '你成了沉默的人',
      text: '你学会了所有规矩，却在每一次开口前都觉得累。会议记录上有你的名字，酒桌上没有。人情世故这门课，你及格了，但用光了自己。',
      good: false,
    }
  }
  return {
    title: '你成了这座城市里的人',
    text: '不好也不坏，往上够不着，往下也不甘心。你懂了一些规矩，欠了一些人情，交了几个真朋友。日子还长，这座城市的故事，也才刚开个头。',
    good: true,
  }
}

export const ENDING_TIPS = [
  '人情不是欠出来的，是处出来的。',
  '面子是别人给的，脸是自己挣的。',
  '话说三分，茶倒七分。',
  '帮忙要慢，还情要快。',
  '饭局上没有闲话，只有还没兑现的话。',
  '会哭的孩子有奶吃，会笑的大人有饭吃。',
]
