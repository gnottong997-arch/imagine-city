const game = document.querySelector('#game');
const debugMode = new URLSearchParams(window.location.search).get('debug') === '1';
const branchCodes = ['DGA', 'DGD', 'IGD', 'AFX', 'DEN'];
let gameData;
let answeredSteps = new Set();
let scores = Object.fromEntries(branchCodes.map((branch) => [branch, 0]));
let selectedCareers = [];

function rankBranches(branchScores, tieBreaker) {
  return [...branchCodes].sort((first, second) => {
    const scoreDifference = (branchScores[second] || 0) - (branchScores[first] || 0);
    if (scoreDifference !== 0) return scoreDifference;
    if (first === tieBreaker) return -1;
    if (second === tieBreaker) return 1;
    return branchCodes.indexOf(first) - branchCodes.indexOf(second);
  });
}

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
    scores = Object.fromEntries(branchCodes.map((branch) => [branch, 0]));
    selectedCareers = [];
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

function renderDistrictStep(stepIndex) {
  const rankedBranches = rankBranches(scores);
  const firstScore = scores[rankedBranches[0]];
  const displayedBranches = rankedBranches.slice(0, 2).filter((branch, index) => (
    index === 0 || firstScore - scores[branch] <= 1
  ));
  const selections = new Map();
  const nextButton = createElement('button', 'ไปต่อ');
  nextButton.type = 'button';
  nextButton.disabled = true;
  nextButton.addEventListener('click', () => renderStep(stepIndex + 1));

  displayedBranches.forEach((branch) => {
    const district = gameData.districts[branch];
    const districtSection = createElement('section', undefined, 'game-district');
    districtSection.append(createElement('h3', district.name));
    districtSection.append(createElement('p', district.npc));

    const options = createElement('div', undefined, 'game-options');
    district.options.forEach((option) => {
      const optionButton = createElement('button', option.text);
      optionButton.type = 'button';
      optionButton.setAttribute('aria-pressed', 'false');
      optionButton.addEventListener('click', () => {
        if (selections.has(branch)) return;
        selections.set(branch, option.career);
        selectedCareers = [...selections.values()];
        options.querySelectorAll('button').forEach((button) => {
          button.disabled = true;
          button.setAttribute('aria-pressed', String(button === optionButton));
        });
        if (selections.size === displayedBranches.length) nextButton.disabled = false;
      });
      options.append(optionButton);
    });

    districtSection.append(options);
    game.append(districtSection);
  });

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

  if (step.type === 'district') {
    renderDistrictStep(stepIndex);
    return;
  }

  if (step.type === 'passport') {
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
        if (step.scored === true) {
          answeredSteps.add(step.id);
          scores[option.branch] += 1;
          console.log('คะแนนสาขา:', { ...scores });
        }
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