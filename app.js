const state = {
  credits: Number(localStorage.getItem("credits") || 120),
  history: JSON.parse(localStorage.getItem("imageHistory") || "[]"),
};

const icons = {
  sparkles:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.7 5.2L19 10l-5.3 1.8L12 17l-1.7-5.2L5 10l5.3-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>',
  moon:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.9 13.5A8.5 8.5 0 1 1 10.5 3.1 7 7 0 0 0 20.9 13.5Z"/></svg>',
  sun:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  arrowRight:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
  wand:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2"/><path d="M15 10V8"/><path d="M12 7h2"/><path d="M18 7h2"/><path d="m5 21 13-13-2-2L3 19l2 2Z"/></svg>',
  image:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.5-3.5a2 2 0 0 0-2.8 0L6 20"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 15H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
  download:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
  plus:
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
};

const form = document.querySelector("#generateForm");
const imageGrid = document.querySelector("#imageGrid");
const historyList = document.querySelector("#historyList");
const creditsEl = document.querySelector("#credits");
const estimatedCostEl = document.querySelector("#estimatedCost");
const countValueEl = document.querySelector("#countValue");
const jobStatus = document.querySelector("#jobStatus");
const clearBtn = document.querySelector("#clearBtn");
const countInput = document.querySelector("#count");
const ratioInput = document.querySelector("#ratio");
const themeToggle = document.querySelector("#themeToggle");

document.querySelectorAll("[data-icon]").forEach((node) => {
  node.innerHTML = icons[node.dataset.icon] || "";
});

function updateCredits() {
  creditsEl.textContent = state.credits;
  localStorage.setItem("credits", String(state.credits));
}

function updateCost() {
  const count = clamp(Number(countInput.value || 1), 1, 4);
  countValueEl.textContent = String(count);
  estimatedCostEl.textContent = String(count * 2);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function dimensionsFromRatio(ratio) {
  const [w, h] = ratio.split(":").map(Number);
  const base = 900;
  if (w === h) return { width: base, height: base };
  if (w > h) return { width: base, height: Math.round((base * h) / w) };
  return { width: Math.round((base * w) / h), height: base };
}

function hashText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function palette(seed) {
  const hueA = seed % 360;
  const hueB = (hueA + 80 + ((seed >> 8) % 70)) % 360;
  const hueC = (hueA + 190 + ((seed >> 16) % 70)) % 360;
  return [
    `hsl(${hueA} 70% 34%)`,
    `hsl(${hueB} 76% 48%)`,
    `hsl(${hueC} 82% 58%)`,
    "rgba(255,255,255,.9)",
  ];
}

function drawGeneratedImage(canvas, job, index) {
  const { width, height } = dimensionsFromRatio(job.ratio);
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.style.aspectRatio = `${width} / ${height}`;

  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);

  const seed = hashText(`${job.prompt}-${job.style}-${index}`);
  const colors = palette(seed);
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.55, colors[1]);
  gradient.addColorStop(1, colors[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 20; i += 1) {
    const x = ((seed >> (i % 18)) % width) + Math.sin(i * seed) * 90;
    const y = ((seed >> ((i + 7) % 18)) % height) + Math.cos(i * seed) * 90;
    const radius = 38 + ((seed >> (i % 8)) % 130);
    ctx.fillStyle = i % 4 === 0 ? colors[3] : colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.38;
  ctx.strokeStyle = "rgba(255,255,255,.74)";
  ctx.lineWidth = Math.max(2, width / 380);
  for (let i = 0; i < 7; i += 1) {
    const offset = (i * width) / 6;
    ctx.beginPath();
    ctx.moveTo(offset - width * 0.35, height);
    ctx.bezierCurveTo(offset, height * 0.62, width - offset, height * 0.36, offset + width * 0.24, 0);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.92;
  ctx.fillStyle = "rgba(12,10,9,.76)";
  ctx.fillRect(0, height - 104, width, 104);
  ctx.fillStyle = "#fff";
  ctx.font = `650 ${Math.max(24, width / 30)}px Microsoft YaHei, sans-serif`;
  ctx.fillText(job.model, 28, height - 60);
  ctx.font = `400 ${Math.max(17, width / 48)}px Microsoft YaHei, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.fillText(job.prompt.slice(0, 30), 28, height - 28);
}

function renderImage(job, index) {
  const template = document.querySelector("#imageCardTemplate");
  const node = template.content.firstElementChild.cloneNode(true);
  const canvas = node.querySelector("canvas");
  node.querySelector(".image-title").textContent = `${job.model} · ${job.ratio}`;
  node.querySelector(".image-subtitle").textContent = job.prompt;

  let generatedImage = null;
  if (job.images && job.images[index]) {
    generatedImage = document.createElement("img");
    generatedImage.className = "generated-image";
    generatedImage.alt = job.prompt;
    generatedImage.src = job.images[index];
    canvas.replaceWith(generatedImage);
  } else {
    drawGeneratedImage(canvas, job, index);
  }

  node.querySelector(".download-btn").addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = `chongsheng-ai-${job.id}-${index + 1}.png`;
    link.href = generatedImage ? generatedImage.src : canvas.toDataURL("image/png");
    link.click();
  });

  return node;
}

function renderHistory() {
  historyList.innerHTML = "";
  if (!state.history.length) {
    const samples = [
      ["商业摄影", "未来感中式茶饮包装海报，干净背景，柔和棚拍光"],
      ["电影分镜", "雨夜街角，霓虹反射，人物背影，宽银幕构图"],
      ["产品海报", "银色耳机悬浮在深色背景中，边缘光，极简排版"],
      ["角色设定", "东方幻想角色设定，细节丰富，服饰纹理清晰"],
    ];
    samples.forEach(([tag, prompt]) => {
      historyList.appendChild(createPromptCard(tag, prompt, "示例提示词"));
    });
    return;
  }

  state.history.slice(0, 8).forEach((job) => {
    historyList.appendChild(createPromptCard(job.style, job.prompt, `${job.model} · ${job.ratio} · ${job.count} 张`));
  });
}

function createPromptCard(tag, prompt, meta) {
  const item = document.createElement("article");
  item.className = "prompt-card";
  item.innerHTML = `<span class="prompt-badge">${escapeHtml(tag)}</span><strong>${escapeHtml(prompt)}</strong><span>${escapeHtml(meta)}</span>`;
  item.addEventListener("click", () => {
    document.querySelector("#prompt").value = prompt;
    document.querySelector("#canvas").scrollIntoView({ behavior: "smooth" });
  });
  return item;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]);
}

function setLoading(isLoading) {
  form.querySelector("button[type='submit']").disabled = isLoading;
  const selectedModel = document.querySelector("#model").value;
  jobStatus.textContent = isLoading ? `生成中，正在调用 ${selectedModel}` : "任务完成";
}

async function requestImages(job) {
  const response = await fetch("/api/generate-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(job),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Image generation failed");
  return result.images || [];
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const prompt = document.querySelector("#prompt").value.trim();
  if (!prompt) {
    jobStatus.textContent = "请先输入提示词";
    return;
  }

  const count = clamp(Number(countInput.value || 1), 1, 4);
  const cost = count * 2;
  if (state.credits < cost) {
    jobStatus.textContent = "点数不足，请调整数量或充值";
    return;
  }

  const job = {
    id: Date.now(),
    prompt,
    negativePrompt: document.querySelector("#negativePrompt").value.trim(),
    model: document.querySelector("#model").value,
    ratio: ratioInput.value,
    style: document.querySelector("#style").value,
    count,
    createdAt: new Date().toLocaleString("zh-CN", { hour12: false }),
  };

  state.credits -= cost;
  updateCredits();
  setLoading(true);
  imageGrid.innerHTML = "";

  try {
    job.images = await requestImages(job);
  } catch (error) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    job.images = [];
    jobStatus.textContent = `真实接口暂不可用，已展示本地预览：${error.message}`;
  }

  for (let index = 0; index < count; index += 1) {
    imageGrid.appendChild(renderImage(job, index));
  }

  state.history.unshift(job);
  state.history = state.history.slice(0, 20);
  localStorage.setItem("imageHistory", JSON.stringify(state.history));
  renderHistory();
  setLoading(false);
});

clearBtn.addEventListener("click", () => {
  imageGrid.innerHTML = '<div class="empty-node"><span class="icon" data-icon="plus"></span><strong>从一条提示词开始</strong><span>生成结果会像节点一样落在画布中</span></div>';
  imageGrid.querySelector("[data-icon]").innerHTML = icons.plus;
  jobStatus.textContent = "等待输入提示词";
});

document.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".segment").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    ratioInput.value = button.dataset.ratio;
  });
});

themeToggle.addEventListener("click", () => {
  document.documentElement.classList.toggle("light");
  const isLight = document.documentElement.classList.contains("light");
  themeToggle.querySelector(".icon").innerHTML = isLight ? icons.sun : icons.moon;
  localStorage.setItem("theme", isLight ? "light" : "dark");
});

if (localStorage.getItem("theme") === "light") {
  document.documentElement.classList.add("light");
  themeToggle.querySelector(".icon").innerHTML = icons.sun;
}

countInput.addEventListener("input", updateCost);

updateCredits();
updateCost();
renderHistory();
