const game = document.querySelector('#game');
const debugMode = new URLSearchParams(window.location.search).get('debug') === '1';
let gameData;
let answeredSteps = new Set();

function createElement(tagName, text, className) {
  const element = document.createElement(tagName);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function renderIntro(data) {
  game.replaceChildren();
  game.append(createElement('h1', data.title));
  game.append(createElement('p', data.hook, 'game-hook'));

  data.story.forEach((paragraph) => {
    game.append(createElement('p', paragraph));
  });

  const instructions = createElement('ul');
  data.howToPlay.forEach((instruction) => {
    instructions.append(createElement('li', instruction));
  });
  game.append(instructions);

  const startButton = createElement('button', 'เริ่มเดินทาง');
  startButton.type = 'button';
  startButton.addEventListener('click', () => {
    answeredSteps = new Set();
    renderStep(0);
  });
  game.append(startButton);
}

function renderProgress() {
  const scoredSteps = gameData.flow.filter((step) => step.scored === true);
  const progress = createElement('div', undefined, 'game-progress');
  progress.setAttribute('aria-label', `ตอบแล้ว ${answeredSteps.size} จาก ${scoredSteps.length} ฉาก`);
  progress.style.display = 'flex';
  progress.style.gap = '6px';
  progress.style.marginBottom = '16px';

  scoredSteps.forEach((step) => {
    const dot = createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.width = '8px';
    dot.style.height = '8px';
    dot.style.borderRadius = '50%';
    dot.style.backgroundColor = answeredSteps.has(step.id) ? '#555' : '#d8d8d8';
    progress.append(dot);
  });

  return progress;
}

function renderContinueButton(stepIndex) {
  const nextButton = createElement('button', 'ไปต่อ');
  nextButton.type = 'button';
  nextButton.addEventListener('click', () => renderStep(stepIndex + 1));
  game.append(nextButton);
}

function renderStep(stepIndex) {
  const step = gameData.flow[stepIndex];
  if (!step) {
    game.replaceChildren(createElement('h2', 'จบเรื่องแล้ว'));
    return;
  }

  game.replaceChildren();
  if (step.type === 'scene' && step.scored === true) game.append(renderProgress());
  game.append(createElement('h2', step.title));
  game.append(createElement('p', step.text));

  if (step.type === 'chapter') {
    renderContinueButton(stepIndex);
    return;
  }

  if (step.type === 'district' || step.type === 'passport') {
    game.append(createElement('p', '(ส่วนนี้ยังไม่ได้ทำ)'));
    renderContinueButton(stepIndex);
    return;
  }

  if (step.type === 'scene') {
    const options = createElement('div', undefined, 'game-options');
    const shuffledOptions = [...step.options];
    for (let index = shuffledOptions.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [shuffledOptions[index], shuffledOptions[randomIndex]] = [shuffledOptions[randomIndex], shuffledOptions[index]];
    }

    shuffledOptions.forEach((option) => {
      const optionButton = createElement('button', option.text);
      optionButton.type = 'button';
      if (debugMode) optionButton.append(createElement('small', option.branch, 'game-option-branch'));
      optionButton.addEventListener('click', () => {
        if (step.scored === true) answeredSteps.add(step.id);
        renderStep(stepIndex + 1);
      });
      options.append(optionButton);
    });
    game.append(options);
  }
}

fetch('data/scenes.json')
  .then((response) => {
    if (!response.ok) throw new Error('Unable to load game data');
    return response.json();
  })
  .then((data) => {
    gameData = data;
    renderIntro(data.intro);
  })
  .catch(() => {
    game.replaceChildren(
      createElement('h1', 'เปิดเกมไม่ได้'),
      createElement('p', 'กรุณาเปิดเกมผ่าน Live Server เพื่อโหลดข้อมูลเกม', 'game-error')
    );
  });