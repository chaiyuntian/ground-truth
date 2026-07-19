/**
 * 所有可调参数集中在这里 —— 系统本身不藏数字。
 * (沿用 pajama-studio /world 的约定:config-driven,一个系统一个配置块。)
 */

export const CHUNK = {
  /** 一个 chunk 的世界尺寸(米) */
  size: 32,
  /** 一个 chunk 每边的顶点数 —— 决定地形精度 */
  segments: 24,
  /** 玩家周围保留的 chunk 半径 */
  viewRadius: 6,
  /** 每帧最多构建几个 chunk —— 流式加载不能卡帧 */
  buildsPerFrame: 2,
} as const

export const TERRAIN = {
  /** 基础地形起伏 */
  amplitude: 5.2,
  frequency: 0.018,
  octaves: 4,
  /** 走廊:路沿 z 轴延伸,|x| 超过这个半宽就开始爬坡 */
  corridorHalfWidth: 11,
  /** 走廊外的坡度 —— 陡,但永远不是墙。离开始终可能,只是从没人提。 */
  wallSteepness: 0.62,
  /** 雾的远端必须等于可视半径,不然会画/生成看不见的东西 */
  get fogFar() {
    return CHUNK.size * CHUNK.viewRadius
  },
} as const

export const PLAYER = {
  walkSpeed: 9.5,
  turnSpeed: 2.4,
  /** 相机在玩家后上方 */
  cameraBack: 9,
  cameraUp: 4.2,
  /** 眼睛离地 */
  eyeHeight: 1.7,
  /** 贴地跟随的柔度(越小越跟脚) */
  groundLerp: 0.18,
} as const

export const CARGO = {
  /** 出发时背着多少个"想说的字" */
  initial: 120,
  /** 环绕玩家的半径 */
  orbitRadius: 1.5,
  orbitHeight: 1.1,
  glyphSize: 0.34,
  /** 掉在地上的字最多保留多少个(封顶一切开销) */
  maxFallen: 900,
} as const

export const TACTIC = {
  /** 每前进多少米推进一句对白 */
  strideBetweenTurns: 26,
  /** 地形疤痕的数量上限 —— 高度查询是纯函数,必须封顶 */
  maxScars: 24,
} as const

/**
 * 角色模型。放在 public/ 下,加载失败就退回胶囊体 —— 游戏不依赖它。
 */
export const CHARACTER = {
  url: '/character.glb',
  targetHeight: 1.74,
  tint: '#efe3cd',
} as const

/** 出口:离开走廊多远算"你走了" */
export const EXIT_DISTANCE = 46
