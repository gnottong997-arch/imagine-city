const game = document.querySelector('#game');
const debugMode = new URLSearchParams(window.location.search).get('debug') === '1';
const branchCodes = ['DGA', 'DGD', 'IGD', 'AFX', 'DEN'];
let gameData;
let answeredSteps = new Set();
let scores = Object.fromEntries(branchCodes.map((branch) => [branch, 0]));
let selectedCareers = [];
let answer52;

function rankBranches(branchScores, tieBreaker) {
  return [...branchCodes].sort((first, second) => {
    const scoreDifference = (branchScores[second] || 0) - (branchScores[first] || 0);
    if (scoreDifference !== 0) return scoreDifference;
    if (first === tieBreaker) return -1;
    if (second === tieBreaker) return 1;
    return branchCodes.indexOf(first) - branchCodes.indexOf(second);
  });
}

function calculateResult(resultScores, finalAnswer52) {
  const rankedBranches = rankBranches(resultScores, finalAnswer52);
  const scoreGap = (resultScores[rankedBranches[0]] || 0) - (resultScores[rankedBranches[1]] || 0);
  return scoreGap <= 1 ? rankedBranches.slice(0, 2) : rankedBranches.slice(0, 1);
}

function logCalculateResultTests() {
  const testCases = [
    {
      label: 'DGA 11',
      scores: { DGA: 11, DGD: 0, IGD: 0, AFX: 0, DEN: 0 },
      answer52: 'DGA'
    },
    {
      label: 'DGA 6, IGD 5',
      scores: { DGA: 6, DGD: 0, IGD: 5, AFX: 0, DEN: 0 },
      answer52: 'DGA'
    },
    {
      label: 'DGA 4, IGD 4, DEN 3 without answer52',
      scores: { DGA: 4, DGD: 0, IGD: 4, AFX: 0, DEN: 3 }
    }
  ];

  testCases.forEach(({ label, scores: testScores, answer52: testAnswer52 }) => {
    console.log(`calculateResult ${label}:`, calculateResult(testScores, testAnswer52));
  });
}

function resetGame() {
  answeredSteps = new Set();
  scores = Object.fromEntries(branchCodes.map((branch) => [branch, 0]));
  selectedCareers = [];
  answer52 = undefined;
  document.documentElement.style.setProperty('--progress', '0');
}

function updateCityProgress() {
  const scoredSteps = gameData.flow.filter((step) => step.scored === true);
  const progress = scoredSteps.length ? answeredSteps.size / scoredSteps.length : 0;
  document.documentElement.style.setProperty('--progress', String(Math.min(progress, 1)));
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
    resetGame();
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

function renderResults() {
  const resultBranches = calculateResult(scores, answer52);
  const isMixed = resultBranches.length === 2;
  document.documentElement.style.setProperty('--progress', '1');
  game.replaceChildren();
  const branchColors = {
    DGA: 'var(--dga)',
    DGD: 'var(--dgd)',
    IGD: 'var(--igd)',
    AFX: 'var(--afx)',
    DEN: 'var(--den)'
  };
  const resultCard = createElement('section', undefined, 'game-result-card');
  resultCard.setAttribute('aria-label', 'ผลลัพธ์ของเธอ');
  resultCard.style.setProperty('--result-color-one', branchColors[resultBranches[0]]);
  resultCard.style.setProperty('--result-color-two', branchColors[resultBranches[1] || resultBranches[0]]);

  if (isMixed) {
    const mixedKey = [...resultBranches].sort().join('+');
    const mixedTitle = gameData.mixed[mixedKey] || Object.entries(gameData.mixed)
      .find(([key]) => key.split('+').sort().join('+') === mixedKey)?.[1];
    resultCard.append(createElement('p', gameData.mixedIntro));
    resultCard.append(createElement('h2', mixedTitle));
  }

  resultBranches.forEach((branch) => {
    const result = gameData.results[branch];
    resultCard.append(createElement(isMixed ? 'h3' : 'h2', result.title));
    resultCard.append(createElement('p', result.text));
    resultCard.append(createElement('p', `เรียนได้ที่ สาขา ${result.major}`));
  });

  const careers = new Set(selectedCareers);
  resultBranches.forEach((branch) => {
    gameData.results[branch].careers.forEach((career) => careers.add(career));
  });
  resultCard.append(createElement('h3', 'อาชีพ'));
  const careerList = createElement('ul');
  careers.forEach((career) => careerList.append(createElement('li', career)));
  resultCard.append(careerList);

  const orbs = createElement('div', undefined, 'result-orbs');
  orbs.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 3; index += 1) orbs.append(createElement('span'));
  resultCard.append(orbs);
  game.append(resultCard);

  if (gameData.outro.title) game.append(createElement('h3', gameData.outro.title));
  game.append(createElement('p', gameData.outro.text));
  game.append(createElement('p', gameData.outro.cta));

  const replayButton = createElement('button', 'เล่นอีกครั้ง');
  replayButton.type = 'button';
  replayButton.addEventListener('click', () => {
    resetGame();
    renderStep(0);
  });
  game.append(replayButton);
}

function renderStep(stepIndex) {
  const step = gameData.flow[stepIndex];
  if (!step) {
    renderResults();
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
          if (step.id === '5.2') answer52 = option.branch;
          updateCityProgress();
          console.log('คะแนนสาขา:', { ...scores });
        }
        renderStep(stepIndex + 1);
      });
      options.append(optionButton);
    });
    game.append(options);
  }
}

logCalculateResultTests();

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