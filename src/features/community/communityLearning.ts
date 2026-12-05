import type { Course } from '../../lib/communityContentApi'

export const learningLevels = [
  { level: 1, title: '入门装机', description: '认识常用 AI 工具，完成环境配置和第一次练习。' },
  { level: 2, title: '专业 Skills', description: '按学科学习资料整理、论文阅读和写作技巧。' },
  { level: 3, title: '个人主页与小工具', description: '从一件小作品开始，跟着课程做出并发布个人项目。' },
  { level: 4, title: '公开展示与共创', description: '分享作品，参考社区案例，并与其他创作者交流。' },
]

export const learningTags = ['通用入门', '经管法', '文史哲', '网页创作', '论文与阅读', '求职与效率']
export const learningCenterUrl = 'https://mcnru5fzet4r.feishu.cn/wiki/space/7699161077480688907'

export const publishedLearningResources: Course[] = [
  { id: 'intro', level: 1, title: 'Aha 新文科 AI 入门手册', description: '从建立认知、安装工具开始，找到适合自己专业的学习路线。', difficulty: '初级', tags: ['通用入门'], contentType: '飞书文档', url: 'https://ahacommunity.feishu.cn/wiki/L934wVM9xircsekvriwcQQbgnEd', deliveryType: 'DIRECT_LINK' },
  { id: 'tools', level: 1, title: 'AI 入门工具包', description: '了解常用桌面 Agent，找到 Windows 和 macOS 的安装指引。', difficulty: '初级', tags: ['通用入门'], contentType: '飞书文档', url: 'https://ahacommunity.feishu.cn/wiki/ZWvAwH7vViJznukBGc1ciZNMntf', deliveryType: 'DIRECT_LINK' },
  { id: 'skills', level: 2, title: '文科生 AI Skills 库', description: '按专业和用途查找适合文科生的 Skills，查看使用指南与场景示例。', difficulty: '中级', tags: ['经管法', '文史哲', '论文与阅读', '求职与效率'], contentType: '飞书文档', url: 'https://ahacommunity.feishu.cn/wiki/KrYIwiaGAiotxzkhcN5cdCS2nyf', deliveryType: 'DIRECT_LINK' },
  { id: 'homepage', level: 3, title: 'Vibe Coding 个人主页课程', description: '跟着课程制作文字阅读、摄影生活或学习与项目展示主页。', difficulty: '中级', tags: ['网页创作'], contentType: '飞书文档', url: 'https://ahacommunity.feishu.cn/wiki/EZdFwO3wuiCwiLkA8BtcgiuwnMe', deliveryType: 'DIRECT_LINK' },
  { id: 'recordings', level: 4, title: '新文科 AI 进阶录播课', description: '学习模型选择、本地知识库、Skill 制作与小工具上线。', difficulty: '高级', tags: ['求职与效率', '网页创作'], contentType: '录播视频', url: 'https://ahacommunity.feishu.cn/wiki/Rd09wPebEiXdRAkq6LecvGponPg', deliveryType: 'DIRECT_LINK' },
  { id: 'cases', level: 4, title: '开源作品案例', description: '阅读文科生的作品案例与成员访谈。', difficulty: '高级', tags: ['经管法', '文史哲', '网页创作'], contentType: '飞书文档', url: 'https://ahacommunity.feishu.cn/wiki/DNV6wISRVixlkbkSJEFcPNbsnHc', deliveryType: 'DIRECT_LINK' },
]
