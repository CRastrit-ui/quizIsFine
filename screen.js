let currentQuizId = null;
let currentQuiz = null;
const channel = new BroadcastChannel('quiz-channel');

document.addEventListener('DOMContentLoaded', () => {
    checkUrlParams();
    channel.addEventListener('message', (event) => {
        if (event.data.type === 'quiz-update' && currentQuizId !== null) {
            loadQuizData(currentQuizId);
        }
    });
});

function checkUrlParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const quizIndex = urlParams.get('quiz');
    if (quizIndex !== null) {
        currentQuizId = parseInt(quizIndex);
        loadQuizData(currentQuizId);
    }
}

function loadQuizData(quizIndex) {
    const quizzes = JSON.parse(localStorage.getItem('quizzes') || '[]');
    const quiz = quizzes[quizIndex];
    currentQuiz = quiz;
    document.getElementById('screen-title').textContent = quiz.title;
    if (quiz.status === 'waiting') {
        document.getElementById('screen-question-text').textContent = 'Ожидание начала квиза...';
        document.getElementById('screen-time-left').textContent = '0';
    } else if (quiz.status === 'active' && quiz.currentQuestion >= 0 && quiz.currentQuestion < quiz.questions.length) {
        const question = quiz.questions[quiz.currentQuestion];
        document.getElementById('screen-question-text').textContent = question.text;
        document.getElementById('screen-time-left').textContent = quiz.timeLeft;
    } else if (quiz.status === 'finished') {
        document.getElementById('screen-question-text').textContent = 'Квиз завершен!';
        document.getElementById('screen-time-left').textContent = '0';
    }
    updateLeaderboard(quiz.participants);
}

function updateLeaderboard(participants) {
    const leaderboard = document.getElementById('screen-leaderboard');
    leaderboard.innerHTML = '';
    participants.sort((a, b) => b.score - a.score);
    participants.forEach(p => {
        const li = document.createElement('li');
        li.textContent = `${p.avatar} ${p.name}: ${p.score} очков`;
        leaderboard.appendChild(li);
    });
}