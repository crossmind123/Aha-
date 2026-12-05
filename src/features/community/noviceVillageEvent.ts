import { communityHref } from '../../lib/communityContentApi'

export const FEISHU_REGISTRATION_URL = ''
export const noviceVillageRegistrationHref = /^https:\/\//i.test(FEISHU_REGISTRATION_URL) ? communityHref(FEISHU_REGISTRATION_URL) : undefined

export const noviceVillageEvent = {
  id: 'novice-village',
  status: '正在报名',
  category: '新文科 AI 新手村',
  listTitle: 'TRAE & Aha 新文科 AI 新手村',
  listTime: '12 月 12 日 – 20 日',
  listVenue: '深圳大学启鸣楼 D101',
  title: 'TRAE on Campus @深圳大学 × 新文科 AI 新手村开村仪式（第一期）',
  subtitle: '零代码基础上手 TRAE，9 天完成你的学习好帮手，角逐 4600 元现金奖金池。',
  registrationNotice: '飞书报名链接即将公布',
  info: [
    ['开村仪式', '2026 年 12 月 12 日（周六）19:00–22:00'],
    ['完整周期', '2026 年 12 月 12 日 – 12 月 20 日（全程 9 天）'],
    ['活动地点', '深圳大学丽湖校区启鸣楼 D101 报告厅（同步开设线上腾讯会议分会场）'],
    ['主办与指导', '主办：Aha community（新文科 AI 社区）、深圳大学人力资源学会。指导：字节跳动 TRAE 官方团队。'],
    ['参评范围', '面向新文科类专业在校学生，包括经济与管理、法学、文学、历史学、哲学、教育学、艺术学、新闻传播与新媒体，以及数字人文等文科交叉专业。'],
  ],
  timeline: [
    ['开村仪式与上手练习', '12 月 12 日 周六 19:00–22:00', '线下启鸣楼 D101 与线上腾讯会议同步开启。包含开村致辞、字节 TRAE 嘉宾分享、个人主页演示、现场自由开发与合影，同步公布「学习科研 · 造个学习好帮手」线上赛题与选题灵感指南。'],
    ['线上自由开发期', '12 月 13 日 – 12 月 18 日 22:00', '围绕「学习科研 · 造个学习好帮手」赛题自由创作网页工具，反复优化并完成部署。'],
    ['期中线上答疑与分享', '12 月 16 日 周三 20:00–21:00', '助教集中答疑、邀请进度突出的同学连麦展示主页，并开展群内抽奖互动。'],
    ['截稿审核与人气评选', '12 月 18 日 22:00 – 12 月 19 日 22:00', '周五 22:00 截止提交并集中审核，随后开启 24 小时人气票评选。'],
    ['线上颁奖直播与社区衔接', '12 月 20 日 周日 20:00–20:45', '线上直播展示优秀作品、宣读获奖名单与领奖流程。活动之后可通过 Aha community 免费开源教程持续学习。'],
  ],
  agenda: [
    ['18:30–19:00', '签到入场与前置核查（助教协助 TRAE 安装与环境准备）'],
    ['19:00–19:15', '暖场与开村仪式启动（公布 9 天赛制、赛题与奖金池）'],
    ['19:15–19:45', '嘉宾主题分享（字节 TRAE 嘉宾分享 AI 原生开发与文科创作方法）'],
    ['19:45–20:30', 'TRAE 产品演示与个人网页入门练习（零基础上手与助教现场答疑）'],
    ['20:30–20:45', '茶歇休整与第一轮 TRAE 官方周边抽奖'],
    ['20:45–21:40', '现场自由开发与测试部署（优化个人主页并启动学习好帮手构思）'],
    ['21:40–21:55', '初版快闪展示与全体合影'],
    ['21:55–22:00', '自由交流、群内发布开发手册与散场'],
  ],
  awards: [
    { title: '一等奖（冠军）', winners: 1, amount: 1500, basis: null },
    { title: '二等奖（亚军）', winners: 2, amount: 800, basis: null },
    { title: '三等奖（季军）', winners: 3, amount: 300, basis: null },
    { title: '最佳人气与传播奖', winners: 2, amount: 200, basis: null },
    { title: '优秀参与奖', winners: 4, amount: 50, basis: '按期完整提交且页面达标的精选作品' },
  ],
  selection: '主奖项与人气传播奖分开评选。12 月 20 日线上直播公开开奖。作品评奖与奖金发放面向新文科类学生。',
  criteria: [
    {
      title: '文科学习与科研场景契合度',
      weight: 35,
      description: '聚焦经管法、文史哲、教育艺术等学科在学习与科研中的高频困扰（如文献精读与综述、法条案例比对、财报与政策文本解读、论文结构梳理、期末记忆与自测），切口具体、对同学真正有用。',
    },
    {
      title: '工具解决力与任务完成度',
      weight: 30,
      description: '打开后能够顺畅运行并完成核心学习任务（如输入材料后稳定输出整理、分析、练习或导出结果），避免空壳页面或概念展示。',
    },
    {
      title: 'TRAE 与 AI 能力运用',
      weight: 20,
      description: '有效借助 TRAE 完成从构想到成品的开发，并在工具中合理结合 AI 能力解决传统文档和表格难以处理的环节，体现文科生借助 AI 跨越技术门槛的巧思。',
    },
    {
      title: '界面清晰度与使用体验',
      weight: 15,
      description: '操作引导直观、打开即用，电脑端与手机端均可顺畅浏览，版面为学习效率服务。',
    },
  ],
  submission: '2026 年 12 月 18 日（周五）22:00 截止提交，作品提交通道与人气统计说明以活动群公告为准。',
} as const

export const noviceVillageHref = `/activity?event=${noviceVillageEvent.id}`
export const prizePool = noviceVillageEvent.awards.reduce((total, award) => total + award.amount * award.winners, 0)
export const winnerCount = noviceVillageEvent.awards.reduce((total, award) => total + award.winners, 0)
