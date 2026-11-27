const game = document.querySelector('#game');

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
  startButton.addEventListener('click', () => renderStep(0));
  game.append(startButton);
}

function renderStep(stepIndex) {
  const step = gameData.flow[stepIndex];
  if (!step) return;

  game.replaceChildren();
  game.append(createElement('h2', step.title));
  game.append(createElement('p', step.text));

  if (step.type === 'chapter') {
    const nextButton = createElement('button', 'ไปต่อ');
    nextButton.type = 'button';
    nextButton.addEventListener('click', () => renderStep(stepIndex + 1));
    game.append(nextButton);
    return;
  }

  if (step.type === 'scene') {
    const options = createElement('div', undefined, 'game-options');
    step.options.forEach((option) => {
      const optionButton = createElement('button', option.text);
      optionButton.type = 'button';
      optionButton.disabled = true;
      options.append(optionButton);
    });
    game.append(options);
  }
}

let gameData;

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