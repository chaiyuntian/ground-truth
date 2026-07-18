/**
 * 界面。游戏进行中,一个评判的字都不出现 ——
 * 战术的名字只在你走完之后才被说出来。
 */

import { TACTIC_LABEL, TACTIC_NOTE, type Turn } from '../game/transcript'

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T

export class Hud {
  private subtitle = $<HTMLDivElement>('#subtitle')
  private count = $<HTMLDivElement>('#count')
  private hint = $<HTMLDivElement>('#hint')
  private loading = $<HTMLDivElement>('#loading')
  private ending = $<HTMLDivElement>('#ending')
  private endTitle = $<HTMLHeadingElement>('#end-title')
  private endLine = $<HTMLParagraphElement>('#end-line')
  private endStats = $<HTMLDivElement>('#end-stats')
  private debrief = $<HTMLDivElement>('#debrief')
  private subTimer = 0

  setLoading(on: boolean) {
    this.loading.classList.toggle('on', on)
  }

  /** 她说了一句。空字符串 = 冷处理,字幕区只留一道停顿。 */
  say(text: string) {
    if (!text) {
      this.subtitle.textContent = ''
      this.subtitle.classList.remove('on')
      this.subtitle.classList.add('silence')
      this.subTimer = 3.2
      return
    }
    this.subtitle.classList.remove('silence')
    this.subtitle.textContent = text
    this.subtitle.classList.add('on')
    this.subTimer = 5.2
  }

  update(dt: number, carrying: number, lost: number) {
    if (this.subTimer > 0) {
      this.subTimer -= dt
      if (this.subTimer <= 0) {
        this.subtitle.classList.remove('on', 'silence')
      }
    }
    this.count.textContent = `${carrying}`
    this.count.classList.toggle('low', carrying < 30)
    void lost
  }

  fadeHint() {
    this.hint.classList.add('gone')
  }

  /**
   * 结束。两种:走完全程,或者离开走廊。
   * 复盘把她说过的每一句标上名字 —— 这是整个游戏唯一一次开口解释。
   */
  showEnding(kind: 'arrived' | 'left', carried: number, lost: number, turns: Turn[]) {
    const could = document.getElementById('could-have')
    if (could) could.remove()

    if (kind === 'left') {
      this.endTitle.textContent = 'You walked off the path.'
      this.endLine.textContent =
        'Nothing stopped you. Nothing ever would have. The path was never a wall — it just went one way, and no one mentioned that you could leave it.'
    } else {
      this.endTitle.textContent = 'You reached the end of the conversation.'
      this.endLine.textContent =
        'You arrived. This is what you were still carrying when you got here.'

      // 走完之后才被告知:出口从第一步就在,只是没人提过。
      // 第一遍必须是干净的,否则这句话就没有分量了。
      const note = document.createElement('div')
      note.id = 'could-have'
      note.textContent =
        'You could have left. The valley walls were steep, but they were never walls — from the very first step you could have turned and climbed out, and the game would have let you. It just never said so. Nothing outside the game says so either.'
      this.endLine.insertAdjacentElement('afterend', note)
    }

    this.endStats.innerHTML = `
      <div><b>${carried}</b><span>still carried</span></div>
      <div><b>${lost}</b><span>left on the ground</span></div>
    `

    this.debrief.innerHTML =
      `<h3>What was said, and what it is called</h3>` +
      turns
        .map(
          (t) => `
        <div class="row">
          <div class="said">${t.text ? escapeHtml(t.text) : '<i>(no reply — you were left to guess)</i>'}</div>
          <div class="named">${TACTIC_LABEL[t.tactic]}</div>
          <div class="note">${TACTIC_NOTE[t.tactic]}</div>
        </div>`,
        )
        .join('')

    this.ending.classList.add('on')
  }

  hideEnding() {
    this.ending.classList.remove('on')
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}
