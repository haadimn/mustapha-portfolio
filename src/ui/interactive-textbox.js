import { createTextBox } from "./textbox.js";
import { renderMarkdown, escapeHtml } from "./markdown.js";

// `node` is the project itself or a part that has its own sub-parts.
function renderList(node, index) {
  const title = node.title ? `<h2>${escapeHtml(node.title)}</h2>\n` : "";
  const intro = node.intro ? renderMarkdown(node.intro) : "";
  const items = node.parts
    .map((part, i) => {
      const cls = i === index ? "topic-item selected" : "topic-item";
      return `<li class="${cls}">${escapeHtml(part.title)}</li>`;
    })
    .join("\n");
  return `${title}${intro}\n<ul class="topic-list">${items}</ul>`;
}

function renderTopic(part) {
  const body = part.body ? renderMarkdown(part.body) : "";
  return `<h2>${escapeHtml(part.title)}</h2>\n${body}`;
}

// Owns the interactive list/topic state for a project with `##` parts.
// Renders through its own text box (same shared TextboxManager singleton
// underneath, so font/sizing/positioning stay identical to plain textboxes).
export class InteractiveTextBox {
  constructor(k, player, gifOverlay, onSelectPart) {
    this.k = k;
    this.player = player;
    this.gifOverlay = gifOverlay;
    this.onSelectPart = onSelectPart;
    this.textbox = createTextBox();
    this.project = null;
    this.node = null; // whose parts are listed
    this.parents = [];
    this.sizePreset = "large";
    this.mode = null; // "list" | "topic" | null
    this.index = 0;
    this.topicIndex = -1;

    k.onButtonPress("up", () => this.up());
    k.onButtonPress("down", () => this.down());
    k.onButtonPress("interact", () => this.interact());
    k.onButtonPress("left", () => this.back());
  }

  render() {
    const html = this.mode === "list"
      ? renderList(this.node, this.index)
      : renderTopic(this.node.parts[this.topicIndex]);
    this.textbox.show(html, this.sizePreset);
    this.scroller().scrollTop = 0;
  }

  // The box has pointer-events: none, so up/down is the only way to scroll it.
  scroller() {
    return document.getElementById("textbox-root");
  }

  open(project, preset = "large") {
    this.project = project;
    this.node = project;
    this.parents = [];
    this.sizePreset = preset;
    this.mode = "list";
    this.index = 0;
    this.player.locked = true;
    this.render();
  }

  close() {
    this.project = null;
    this.mode = null;
    this.player.locked = false;
    this.textbox.hide();
    this.gifOverlay.hide();
  }

  isActive() {
    return this.mode !== null;
  }

  up() {
    if (this.mode === "topic") this.scroller().scrollBy(0, -60);
    if (this.mode !== "list") return;
    this.index = (this.index - 1 + this.node.parts.length) % this.node.parts.length;
    this.render();
  }

  down() {
    if (this.mode === "topic") this.scroller().scrollBy(0, 60);
    if (this.mode !== "list") return;
    this.index = (this.index + 1) % this.node.parts.length;
    this.render();
  }

  interact() {
    if (!this.isActive()) return;
    if (this.mode === "list") {
      const part = this.node.parts[this.index];
      if (this.onSelectPart?.(part, this.project)) return;
      if (part.parts.length > 0) {
        this.parents.push({ node: this.node, index: this.index });
        this.node = part;
        this.index = 0;
        this.render();
        return;
      }
      this.mode = "topic";
      this.topicIndex = this.index;
      this.render();
      return;
    }
    if (this.topicIndex + 1 < this.node.parts.length) {
      this.index = this.topicIndex + 1;
      this.mode = "list";
      this.interact();
    }
  }

  back() {
    if (!this.isActive()) return;
    if (this.mode === "topic") {
      this.mode = "list";
      this.render();
      return;
    }
    const parent = this.parents.pop();
    if (parent) {
      this.node = parent.node;
      this.index = parent.index;
      this.render();
      return;
    }
    this.close();
  }
}
