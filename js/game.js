const game = document.querySelector('#game');
const city = document.querySelector('.city');
const debugMode = new URLSearchParams(window.location.search).get('debug') === '1';
const branchCodes = ['DGA', 'DGD', 'IGD', 'AFX', 'DEN'];
let gameData;
let answeredSteps = new Set();
let answersByStep = new Map();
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

function resetGame() {
  answeredSteps = new Set();
  answersByStep = new Map();
  scores = Object.fromEntries(branchCodes.map((branch) => [branch, 0]));
  selectedCareers = [];
  answer52 = undefined;
  document.documentElement.style.setProperty('--progress', '0');
  updateCityTube(0);
}

function updateCityTube(progress) {
  const fillWidth = `${90 * Math.max(0, Math.min(progress, 1))}%`;
  document.querySelectorAll('.city-progress-fill').forEach((fill) => {
    fill.style.width = fillWidth;
  });
}

function updateCityProgress() {
  const scoredSteps = gameData.flow.filter((step) => step.scored === true);
  const progress = scoredSteps.length ? answeredSteps.size / scoredSteps.length : 0;
  const boundedProgress = Math.min(progress, 1);
  document.documentElement.style.setProperty('--progress', String(boundedProgress));
  updateCityTube(boundedProgress);
}

function createElement(tagName, text, className) {
  const element = document.createElement(tagName);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function createBackButton(stepIndex) {
  const backButton = createElement('button', 'ย้อนกลับ', 'scene-back');
  backButton.type = 'button';
  backButton.addEventListener('click', () => {
    if (stepIndex === 0) {
      renderIntro(gameData.intro);
      return;
    }
    renderStep(Math.min(stepIndex - 1, gameData.flow.length - 1));
  });
  return backButton;
}

function renderIntro(data) {
  game.replaceChildren();
  game.classList.remove('step-screen', 'scene-screen');
  game.classList.add('intro-layout');
  city.remove();

  const copy = createElement('div', undefined, 'intro-copy');
  copy.append(createElement('h1', data.title));
  const story = createElement('div', undefined, 'intro-story');
  story.append(createElement('p', data.hook, 'game-hook'));
  data.story.forEach((paragraph) => {
    story.append(createElement('p', paragraph));
  });
  copy.append(story);

  const instructions = createElement('ul');
  data.howToPlay.forEach((instruction) => {
    instructions.append(createElement('li', instruction));
  });
  copy.append(instructions);

  const startButton = createElement('button', 'เริ่มเดินทาง');
  startButton.type = 'button';
  startButton.addEventListener('click', () => {
    resetGame();
    renderStep(0);
  });
  copy.append(startButton);

  const illustration = createElement('div', undefined, 'intro-illustration');
  illustration.setAttribute('aria-hidden', 'true');
  const introImage = createElement('img', undefined, 'intro-image');
  introImage.src = 'images/1.png';
  introImage.alt = '';
  illustration.append(introImage);
  game.append(copy, illustration);
}

function renderProgress() {
  const scoredSteps = gameData.flow.filter((step) => step.scored === true);
  const progress = createElement('div', undefined, 'game-progress');
  progress.setAttribute('aria-label', `ตอบแล้ว ${answeredSteps.size} จาก ${scoredSteps.length} ฉาก`);
  progress.style.display = 'flex';
  progress.style.gap = '6px';
  progress.style.marginBottom = '0';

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

function renderPassportStep(stepIndex) {
  const form = createElement('form', undefined, 'passport-form');
  form.autocomplete = 'off';
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    renderStep(stepIndex + 1);
  });
  form.append(createElement('p', gameData.passport.privacyNote, 'passport-privacy'));

  gameData.passport.fields.forEach((field) => {
    if (field.type === 'text') {
      const fieldLabel = createElement('label', field.label, 'passport-field-label');
      const input = createElement('input');
      input.type = 'text';
      input.name = field.id;
      input.autocomplete = 'off';
      fieldLabel.append(input);
      form.append(fieldLabel);
      return;
    }

    const fieldset = createElement('fieldset', undefined, 'passport-field');
    fieldset.append(createElement('legend', field.label));
    const controls = [];

    field.options.forEach((option) => {
      const optionLabel = createElement('label', option, 'passport-option');
      const input = createElement('input');
      input.type = field.type === 'single' ? 'radio' : 'checkbox';
      input.name = field.id;
      input.value = option;
      optionLabel.prepend(input);
      fieldset.append(optionLabel);
      controls.push(input);

      if (field.type === 'multi' && field.max) {
        input.addEventListener('change', () => {
          const atLimit = controls.filter((control) => control.checked).length >= field.max;
          controls.forEach((control) => {
            control.disabled = atLimit && !control.checked;
          });
        });
      }
    });

    form.append(fieldset);
  });

  const continueButton = createElement('button', 'ไปต่อ', 'passport-submit');
  continueButton.type = 'submit';
  form.append(continueButton);
  game.append(form);
}

function renderResults() {
  const resultBranches = calculateResult(scores, answer52);
  const isMixed = resultBranches.length === 2;
  document.documentElement.style.setProperty('--progress', '1');
  updateCityTube(1);
  game.replaceChildren();
  game.classList.add('step-screen');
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

  const characters = createElement('div', undefined, 'result-characters');
  characters.dataset.count = String(resultBranches.length);
  resultBranches.forEach((branch) => {
    const character = createElement('img', undefined, 'result-character');
    character.src = `images/characters/${branch.toLowerCase()}.PNG`;
    character.alt = gameData.results[branch].title;
    characters.append(character);
  });
  resultCard.append(characters);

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

  const replayButton = createElement('button', 'เล่นอีกครั้ง');
  replayButton.type = 'button';
  replayButton.addEventListener('click', () => {
    resetGame();
    renderStep(0);
  });
  game.append(replayButton);
}

function renderScene(step, stepIndex) {
  const header = createElement('header', undefined, 'scene-header');
  const toolbar = createElement('div', undefined, 'scene-toolbar');
  toolbar.append(createBackButton(stepIndex));
  if (step.scored === true) toolbar.append(renderProgress());
  header.append(toolbar, createElement('h2', step.title, 'scene-title'));

  const sceneLayout = createElement('div', undefined, 'scene-layout');
  const sceneStory = createElement('div', undefined, 'scene-story');
  const illustration = createElement('div', undefined, 'scene-illustration');
  illustration.setAttribute('aria-hidden', 'true');
  if (step.id === '1.1') {
    illustration.classList.add('scene-illustration-light');
    const lightImage = createElement('img', undefined, 'scene-light');
    lightImage.src = 'images/light.png';
    lightImage.alt = '';
    illustration.append(lightImage);
  } else if (step.id === '1.2') {
    illustration.classList.add('scene-illustration-light');
    const itemImage = createElement('img', undefined, 'scene-light');
    itemImage.src = 'images/item.png';
    itemImage.alt = '';
    illustration.append(itemImage);
  } else if (step.id === '1.3') {
    illustration.classList.add('scene-illustration-light');
    const crossroadsImage = createElement('img', undefined, 'scene-light');
    crossroadsImage.src = 'images/1-3.png';
    crossroadsImage.alt = '';
    illustration.append(crossroadsImage);
  } else if (step.id === '2.1') {
    illustration.classList.add('scene-illustration-light');
    const bridgeImage = createElement('img', undefined, 'scene-light');
    bridgeImage.src = 'images/2-1.png';
    bridgeImage.alt = '';
    illustration.append(bridgeImage);
  } else if (step.id === '2.2') {
    illustration.classList.add('scene-illustration-light');
    const childImage = createElement('img', undefined, 'scene-light');
    childImage.src = 'images/2-2.png';
    childImage.alt = '';
    illustration.append(childImage);
  } else if (step.id === '2.3') {
    illustration.classList.add('scene-illustration-light');
    const shopImage = createElement('img', undefined, 'scene-light');
    shopImage.src = 'images/2-3.png';
    shopImage.alt = '';
    illustration.append(shopImage);
  } else if (step.id === 'gate') {
    illustration.classList.add('scene-illustration-light');
    const gateImage = createElement('img', undefined, 'scene-light');
    gateImage.src = 'images/3.png';
    gateImage.alt = '';
    illustration.append(gateImage);
  } else if (step.id === '4.1') {
    illustration.classList.add('scene-illustration-light');
    const friendsImage = createElement('img', undefined, 'scene-light');
    friendsImage.src = 'images/4-1.png';
    friendsImage.alt = '';
    illustration.append(friendsImage);
  } else if (step.id === '4.2') {
    illustration.classList.add('scene-illustration-light');
    const disagreementImage = createElement('img', undefined, 'scene-light');
    disagreementImage.src = 'images/4-2.png';
    disagreementImage.alt = '';
    illustration.append(disagreementImage);
  } else if (step.id === '5.1') {
    illustration.classList.add('scene-illustration-light');
    const stageImage = createElement('img', undefined, 'scene-light');
    stageImage.src = 'images/5-1.png';
    stageImage.alt = '';
    illustration.append(stageImage);
  } else if (step.id === '5.2') {
    illustration.classList.add('scene-illustration-light');
    const restoredColorImage = createElement('img', undefined, 'scene-light');
    restoredColorImage.src = 'images/5-2.png';
    restoredColorImage.alt = '';
    illustration.append(restoredColorImage);
  } else {
    illustration.append(city.cloneNode(true));
  }
  sceneStory.append(illustration, createElement('p', step.text));

  const options = createElement('div', undefined, 'game-options scene-options');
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
        const previousBranch = answersByStep.get(step.id);
        if (previousBranch) scores[previousBranch] -= 1;
        scores[option.branch] += 1;
        answersByStep.set(step.id, option.branch);
        answeredSteps.add(step.id);
        if (step.id === '5.2') answer52 = option.branch;
        updateCityProgress();
      }
      renderStep(stepIndex + 1);
    });
    options.append(optionButton);
  });

  sceneLayout.append(sceneStory, options);
  game.append(header, sceneLayout);
}

function renderStep(stepIndex) {
  const step = gameData.flow[stepIndex];
  if (city.parentElement !== document.body) document.body.insertBefore(city, game);
  game.classList.remove('intro-layout');
  game.classList.toggle('step-screen', Boolean(step));
  game.classList.toggle('scene-screen', step?.type === 'scene');
  if (!step) {
    renderResults();
    return;
  }

  game.replaceChildren();
  if (step.type === 'scene') {
    renderScene(step, stepIndex);
    return;
  }

  const toolbar = createElement('div', undefined, 'scene-toolbar');
  toolbar.append(createBackButton(stepIndex));
  game.append(toolbar);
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
    renderPassportStep(stepIndex);
    return;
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