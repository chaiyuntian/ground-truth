/**
 * 逐字稿 = 关卡。
 *
 * 这是"语料只提供语法"那条原则的落地:战术标签(tactic)取自公开的分类法,
 * 但**每一句台词都是原创的** —— 没有任何一句来自真人的受暴自述。
 * 理由有三:同意、授权、以及语料原文本身写得不好。详见 docs/sources.md。
 *
 * 分类法来源:
 *   - MentalManip (ACL 2024) 的操控技术标注体系
 *   - IPVS《亲密关系PUA受害量表》三维度:权力控制 / 情感勒索 / 价值否定
 *   - Duluth 权力控制轮、DARVO (Freyd)、Gottman 的"轻蔑"
 */

/** 七个战术 —— 每一个对应一个地形动词,见 tactics.ts */
export type Tactic =
  | 'belittle' // 贬低:你说的事不值一提
  | 'negate' // 全盘否定:你整个人没有优点
  | 'gaslight' // 否认现实:那件事不是你记得的那样
  | 'stonewall' // 冷处理:不回应,让你悬着
  | 'darvo' // 倒打一耙:受害者与加害者调换
  | 'guilt' // 情感勒索:你让我很痛苦
  | 'control' // 权力控制:缩小你被允许的范围

/** IPVS 的三个维度 —— 用作地形形变的三条轴 */
export type Dimension = 'devaluation' | 'blackmail' | 'control'

export type Turn = {
  text: string
  tactic: Tactic
  dimension: Dimension
  /** 强度 0..1 —— 决定地形形变的幅度 */
  intensity: number
}

export type Transcript = {
  id: string
  title: string
  /** 你出发时背着的、想说的话 */
  carrying: string
  turns: Turn[]
}

export const TRANSCRIPTS: Transcript[] = [
  {
    id: 'symmetry',
    title: 'Symmetry',
    carrying: 'I found a long hair on my left arm and another one in the exact mirror spot',
    turns: [
      { text: "I don't want to hear it. That's such a childish thing to notice.", tactic: 'belittle', dimension: 'devaluation', intensity: 0.35 },
      { text: "Can you say one thing a normal person would say.", tactic: 'belittle', dimension: 'devaluation', intensity: 0.45 },
      { text: "I never said that. You're remembering it wrong again.", tactic: 'gaslight', dimension: 'control', intensity: 0.6 },
      { text: "", tactic: 'stonewall', dimension: 'control', intensity: 0.5 },
      { text: "When I look at you, all I see is flaws. I can't find a single good thing.", tactic: 'negate', dimension: 'devaluation', intensity: 1.0 },
      { text: "Do you know what it does to me, having to manage you like this?", tactic: 'guilt', dimension: 'blackmail', intensity: 0.7 },
      { text: "You don't need to tell anyone about this. It stays here.", tactic: 'control', dimension: 'control', intensity: 0.65 },
      { text: "I have been nothing but patient. You're the one making this hard.", tactic: 'darvo', dimension: 'blackmail', intensity: 0.8 },
      { text: "", tactic: 'stonewall', dimension: 'control', intensity: 0.75 },
      { text: "Do you really hate being around me that much?", tactic: 'darvo', dimension: 'blackmail', intensity: 1.0 },
    ],
  },
]

/** 战术的人类可读名 —— 只在结束后的复盘里出现,游戏进行中一个字都不评判。 */
export const TACTIC_LABEL: Record<Tactic, string> = {
  belittle: 'Belittling',
  negate: 'Global negation',
  gaslight: 'Gaslighting',
  stonewall: 'Stonewalling',
  darvo: 'DARVO — reversing victim and offender',
  guilt: 'Guilt-tripping',
  control: 'Isolation / control',
}

export const TACTIC_NOTE: Record<Tactic, string> = {
  belittle: 'Your interest itself is treated as a defect. The subject never gets discussed.',
  negate: 'Not a complaint about an action — a verdict on the whole person.',
  gaslight: 'Your memory is contradicted, so the disagreement becomes about your reliability.',
  stonewall: 'Withdrawal used as a punishment. You are left to guess what you did.',
  darvo: 'The person who caused the harm becomes the one who was wronged.',
  guilt: 'Your feelings are reframed as a cost she is heroically absorbing.',
  control: "The range of what you're allowed to do quietly narrows.",
}
