const defaultCode = '1111';
let currentQuizId = null;
let currentQuiz = null;
let currentQuestionIndex = 0;
let participants = [];
let timerInterval = null;
let timeLeft = 0;
let isTeacher = false;
let selectedAvatar = '😀';
const channel = new BroadcastChannel('quiz-channel');

document.addEventListener('DOMContentLoaded', () => {
    loadQuizzes();
    setupEventListeners();
    checkUrlParams();
    channel.addEventListener('message', (event) => {
        if (event.data.type === 'quiz-update' && currentQuizId !== null) {
            loadQuizData(currentQuizId);
        }
    });
    setupAvatarSelection();
});

function setupAvatarSelection() {
    document.querySelectorAll('.avatar-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.avatar-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedAvatar = btn.dataset.avatar;
            document.getElementById('join-quiz-btn').disabled = false;
        });
    });
}

function setupEventListeners() {
    document.getElementById('login-btn').addEventListener('click', login);
    document.getElementById('create-quiz-btn').addEventListener('click', showQuizForm);
    document.getElementById('add-question-btn').addEventListener('click', addQuestion);
    document.getElementById('save-quiz-btn').addEventListener('click', saveQuiz);
    document.getElementById('start-quiz-btn').addEventListener('click', startQuiz);
    document.getElementById('join-quiz-btn').addEventListener('click', joinQuiz);
    document.getElementById('next-btn').addEventListener('click', nextQuestion);
}

function login() {
    const code = document.getElementById('code-input').value;
    if (code === defaultCode) {
        document.getElementById('login-container').style.display = 'none';
        document.getElementById('teacher-panel').style.display = 'block';
    } else {
        document.getElementById('error-msg').style.display = 'block';
    }
}

function showQuizForm() {
    document.getElementById('quiz-form').style.display = 'block';
}

function addQuestion() {
    const questionsDiv = document.getElementById('questions');
    const questionDiv = document.createElement('div');
    questionDiv.className = 'question';
    questionDiv.innerHTML = `
        <input type="text" class="question-text" placeholder="Вопрос">
        <input type="text" class="option1" placeholder="Вариант 1">
        <input type="text" class="option2" placeholder="Вариант 2">
        <input type="text" class="option3" placeholder="Вариант 3">
        <input type="text" class="option4" placeholder="Вариант 4">
        <select class="correct-answer">
            <option value="0">Вариант 1</option>
            <option value="1">Вариант 2</option>
            <option value="2">Вариант 3</option>
            <option value="3">Вариант 4</option>
        </select>
        <button class="remove-question">Удалить вопрос</button>
    `;
    questionsDiv.appendChild(questionDiv);
    questionDiv.querySelector('.remove-question').addEventListener('click', () => questionDiv.remove());
}

function saveQuiz() {
    const title = document.getElementById('quiz-title').value;
    const time = parseInt(document.getElementById('question-time').value);
    const questions = Array.from(document.querySelectorAll('.question')).map(q => ({
        text: q.querySelector('.question-text').value,
        options: [
            q.querySelector('.option1').value,
            q.querySelector('.option2').value,
            q.querySelector('.option3').value,
            q.querySelector('.option4').value
        ],
        correct: parseInt(q.querySelector('.correct-answer').value)
    }));

    const quiz = { title, time, questions, status: 'created', currentQuestion: -1, timeLeft: 0, participants: [] };
    const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
    quizzes.push(quiz);
    localStorage.setItem('quizzes', JSON.stringify(quizzes));
    channel.postMessage({ type: 'quiz-update' });

    document.getElementById('quiz-form').style.display = 'none';
    document.getElementById('quiz-title').value = '';
    document.getElementById('question-time').value = '';
    document.getElementById('questions').innerHTML = '<div class="question"><input type="text" class="question-text" placeholder="Вопрос"><input type="text" class="option1" placeholder="Вариант 1"><input type="text" class="option2" placeholder="Вариант 2"><input type="text" class="option3" placeholder="Вариант 3"><input type="text" class="option4" placeholder="Вариант 4"><select class="correct-answer"><option value="0">Вариант 1</option><option value="1">Вариант 2</option><option value="2">Вариант 3</option><option value="3">Вариант 4</option></select><button class="remove-question">Удалить вопрос</button></div>';
    loadQuizzes();
}

function loadQuizzes() {
    const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
    const quizzesUl = document.getElementById('quizzes');
    quizzesUl.innerHTML = '';
    quizzes.forEach((quiz, index) => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${quiz.title}</span> <button onclick="selectQuiz(${index})">Выбрать</button>`;
        quizzesUl.appendChild(li);
    });
}

function selectQuiz(index) {
    currentQuizId = index;
    const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
    currentQuiz = quizzes[index];
    document.getElementById('quiz-title-display').textContent = currentQuiz.title;
    document.getElementById('teacher-panel').style.display = 'none';
    document.getElementById('quiz-start').style.display = 'block';
    generateQRCode();
}

function generateQRCode() {
    const url = window.location.origin + '/screen.html?quiz=' + currentQuizId;
    document.getElementById('qrcode').innerHTML = '';
    new QRCode(document.getElementById('qrcode'), url);
}

function startQuiz() {
    isTeacher = true;
    const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
    quizzes[currentQuizId].status = 'active';
    quizzes[currentQuizId].currentQuestion = 0;
    quizzes[currentQuizId].timeLeft = quizzes[currentQuizId].time;
    localStorage.setItem('quizzes', JSON.stringify(quizzes));
    channel.postMessage({ type: 'quiz-update' });
    document.getElementById('quiz-start').style.display = 'none';
    document.getElementById('quiz-container').style.display = 'block';
    showQuestion();
}

function joinQuiz() {
    const name = document.getElementById('participant-name').value;
    if (name) {
        const participant = { name, avatar: selectedAvatar, score: 0 };
        const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
        quizzes[currentQuizId].participants.push(participant);
        localStorage.setItem('quizzes', JSON.stringify(quizzes));
        channel.postMessage({ type: 'quiz-update' });
        document.getElementById('participant-entry').style.display = 'none';
        document.getElementById('waiting-room').style.display = 'block';
        listenToQuiz();
    }
}

function loadQuizData(quizIndex) {
    const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
    const quiz = quizzes[quizIndex];
    currentQuiz = quiz;
    currentQuestionIndex = quiz.currentQuestion;
    timeLeft = quiz.timeLeft;
    document.getElementById('current-quiz-title').textContent = quiz.title;
    if (quiz.status === 'waiting') {
        document.getElementById('waiting-room').style.display = 'block';
        document.getElementById('quiz-container').style.display = 'none';
        document.getElementById('results').style.display = 'none';
    } else if (quiz.status === 'active' && currentQuestionIndex >= 0 && currentQuestionIndex < quiz.questions.length) {
        document.getElementById('waiting-room').style.display = 'none';
        document.getElementById('quiz-container').style.display = 'block';
        document.getElementById('results').style.display = 'none';
        showQuestion(quiz.questions[currentQuestionIndex]);
    } else if (quiz.status === 'finished') {
        document.getElementById('waiting-room').style.display = 'none';
        document.getElementById('quiz-container').style.display = 'none';
        document.getElementById('results').style.display = 'block';
        showResults();
    }
}

function listenToQuiz() {
    // Updates are handled via BroadcastChannel
}

function showQuestion(question) {
    document.getElementById('question-text').textContent = question.text;
    const optionsDiv = document.getElementById('options');
    optionsDiv.innerHTML = '';
    question.options.forEach((option, index) => {
        const btn = document.createElement('button');
        btn.textContent = option;
        btn.addEventListener('click', () => answerQuestion(index));
        optionsDiv.appendChild(btn);
    });
    document.getElementById('time-left').textContent = timeLeft;
    if (isTeacher) {
        timerInterval = setInterval(() => {
            timeLeft--;
            document.getElementById('time-left').textContent = timeLeft;
            const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
            quizzes[currentQuizId].timeLeft = timeLeft;
            localStorage.setItem('quizzes', JSON.stringify(quizzes));
            channel.postMessage({ type: 'quiz-update' });
            if (timeLeft <= 0) {
                clearInterval(timerInterval);
                nextQuestion();
            }
        }, 1000);
    }
}

function answerQuestion(selectedIndex) {
    clearInterval(timerInterval);
    const question = currentQuiz.questions[currentQuestionIndex];
    const participantIndex = currentQuiz.participants.findIndex(p => p.name === document.getElementById('participant-name').value);
    if (participantIndex !== -1) {
        if (selectedIndex === question.correct) {
            currentQuiz.participants[participantIndex].score += 1;
        }
        const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
        quizzes[currentQuizId].participants = currentQuiz.participants;
        localStorage.setItem('quizzes', JSON.stringify(quizzes));
        channel.postMessage({ type: 'quiz-update' });
    }
    document.getElementById('next-btn').style.display = 'block';
}

function nextQuestion() {
    if (isTeacher) {
        currentQuestionIndex++;
        const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
        if (currentQuestionIndex >= currentQuiz.questions.length) {
            quizzes[currentQuizId].status = 'finished';
        } else {
            quizzes[currentQuizId].currentQuestion = currentQuestionIndex;
            quizzes[currentQuizId].timeLeft = currentQuiz.time;
        }
        localStorage.setItem('quizzes', JSON.stringify(quizzes));
        channel.postMessage({ type: 'quiz-update' });
    }
    document.getElementById('next-btn').style.display = 'none';
}

function showResults() {
    document.getElementById('quiz-container').style.display = 'none';
    document.getElementById('results').style.display = 'block';
    const leaderboard = document.getElementById('leaderboard');
    leaderboard.innerHTML = '';
    currentQuiz.participants.sort((a, b) => b.score - a.score);
    currentQuiz.participants.forEach(p => {
        const li = document.createElement('li');
        li.textContent = `${p.name}: ${p.score} очков`;
        leaderboard.appendChild(li);
    });
}

function checkUrlParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const quizIndex = urlParams.get('quiz');
    if (quizIndex !== null) {
        currentQuizId = parseInt(quizIndex);
        document.getElementById('login-container').style.display = 'none';
        document.getElementById('participant-entry').style.display = 'block';
    }
}