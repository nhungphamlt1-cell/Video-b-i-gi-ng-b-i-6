'use strict';

// Các câu hỏi, đáp án và mốc thời gian được chép theo tài liệu DOCX người dùng cung cấp.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxY-RUsxHa0IMZykSU1C8UxN92fItK_nycMQlr2B0aBof90-6ZpT_x788ixFNSZaKoh/exec';
const QUESTIONS = [
  {number:1,time:97,answer:'A',text:'Nguyên nhân của sự biến đổi tuần hoàn tính chất của các nguyên tố là:',options:{A:'Sự biến đổi tuần hoàn về cấu hình electron lớp ngoài cùng',B:'Sự lặp lại về điện tích hạt nhân',C:'Sự giống nhau về số lớp electron',D:'Sự giống nhau về số hạt neutron'}},
  {number:2,time:179,answer:'A',text:'Trong các nguyên tố sau: F, Cl, Br, I. Nguyên tố nào có bán kính nguyên tử nhỏ nhất?',options:{A:'F',B:'Cl',C:'Br',D:'I'}},
  {number:3,time:260,answer:'D',text:'Trong các nguyên tố sau: Mg, Al, P, S, Cl. Nguyên tố nào có độ âm điện lớn nhất?',options:{A:'Mg',B:'Al',C:'S',D:'Cl'}},
  {number:4,time:299,answer:'C',text:'Trong một nhóm A theo chiều tăng dần của điện tích hạt nhân, bán kính nguyên tử biến đổi như thế nào?',options:{A:'Giảm dần',B:'Không đổi',C:'Tăng dần',D:'Giảm rồi tăng'}},
  {number:5,time:378,answer:'B',text:'Trong các nguyên tố sau: Mg, Al, Si. Nguyên tố nào có bán kính nguyên tử lớn nhất?',options:{A:'Al',B:'Mg',C:'Các nguyên tố có bán kính bằng nhau',D:'Si'}},
  {number:6,time:405,answer:'B',text:'Thông tin nào của nguyên tử sau đây không biến đổi tuần hoàn?',options:{A:'Độ âm điện',B:'Nguyên tử khối',C:'Tính phi kim',D:'Tính acid của hợp chất'}}
];

const $ = id => document.getElementById(id);
const video = $('lessonVideo');
const correctAudio = new Audio('assets/correct.mp3');
const wrongAudio = new Audio('assets/wrong.wav');
correctAudio.preload = 'auto'; wrongAudio.preload = 'auto';
let currentIndex = 0;
let wrongAttempts = 0;
let startedAt = 0;
let accumulatedSeconds = 0;
let timerHandle = null;
let isQuestionOpen = false;
let isAudioPlaying = false;
let programmaticSeek = false;
let lastSafeTime = 0;
let sessionFinished = false;
let audioFallback = null;

function formatTime(seconds){
  const n = Math.max(0,Math.floor(seconds||0));
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
function updateStats(){
  const done = currentIndex;
  $('doneCount').textContent = `${done}/${QUESTIONS.length}`;
  $('wrongCount').textContent = String(wrongAttempts);
  $('progressText').textContent = `${Math.round(done/QUESTIONS.length*100)}%`;
  $('progressBar').style.width = `${done/QUESTIONS.length*100}%`;
  $('checkpointLabel').textContent = `Câu hỏi: ${done}/${QUESTIONS.length}`;
  const elapsed = accumulatedSeconds + (startedAt ? (Date.now()-startedAt)/1000 : 0);
  $('studyTime').textContent = formatTime(elapsed);
}
function elapsedSeconds(){return Math.round(accumulatedSeconds+(startedAt?(Date.now()-startedAt)/1000:0));}
function showQuestion(){
  if(currentIndex>=QUESTIONS.length || sessionFinished)return;
  isQuestionOpen=true;
  video.pause();
  const q=QUESTIONS[currentIndex];
  $('questionNumber').textContent=`CÂU ${q.number}/${QUESTIONS.length}`;
  $('questionTitle').textContent=q.text;
  $('answerFeedback').textContent='Chọn một đáp án để tiếp tục video.';
  $('answerFeedback').className='feedback';
  const box=$('answerOptions'); box.innerHTML='';
  Object.entries(q.options).forEach(([letter,label])=>{
    const btn=document.createElement('button'); btn.type='button'; btn.className='option';
    const key=document.createElement('span'); key.className='option-letter'; key.textContent=letter;
    const txt=document.createElement('span'); txt.textContent=label;
    btn.append(key,txt); btn.addEventListener('click',()=>chooseAnswer(letter,btn)); box.append(btn);
  });
  $('questionOverlay').classList.remove('hidden');
}
function lockOptions(){document.querySelectorAll('.option').forEach(b=>b.disabled=true);}
function playSound(audio){
  return new Promise(resolve=>{
    let done=false;
    const finish=()=>{if(done)return;done=true;clearTimeout(audioFallback);audio.removeEventListener('ended',finish);audio.removeEventListener('error',finish);isAudioPlaying=false;resolve();};
    audio.addEventListener('ended',finish,{once:true}); audio.addEventListener('error',finish,{once:true});
    isAudioPlaying=true;
    audio.currentTime=0;
    const duration=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:3;
    audioFallback=setTimeout(finish,Math.max(2500,(duration+1)*1000));
    const p=audio.play(); if(p&&p.catch)p.catch(finish);
  });
}
async function chooseAnswer(letter,button){
  if(!isQuestionOpen || isAudioPlaying)return;
  const q=QUESTIONS[currentIndex]; lockOptions();
  if(letter===q.answer){
    button.classList.add('correct'); $('answerFeedback').textContent='Chính xác! Em đã nắm được kiến thức. Video sẽ tiếp tục sau âm thanh.'; $('answerFeedback').className='feedback good';
    await playSound(correctAudio);
    $('questionOverlay').classList.add('hidden'); isQuestionOpen=false; currentIndex++; updateStats();
    if(currentIndex>=QUESTIONS.length){
      // Tiếp tục phát phần kết của video nếu còn thời lượng.
      if(video.currentTime>=video.duration-0.5)finishLesson(); else video.play().catch(()=>{});
    } else { video.play().catch(()=>{}); }
  }else{
    wrongAttempts++; updateStats(); button.classList.add('wrong');
    $('answerFeedback').textContent='Chưa chính xác. Hãy xem lại đoạn kiến thức nhé!'; $('answerFeedback').className='feedback bad';
    await playSound(wrongAudio);
    // Sau khi âm thanh sai kết thúc, tua về 10 giây trước mốc hỏi và phát lại.
    $('questionOverlay').classList.add('hidden'); isQuestionOpen=false;
    const replayTo=Math.max(0,q.time-10);
    programmaticSeek=true; video.currentTime=replayTo; lastSafeTime=replayTo;
    setTimeout(()=>{programmaticSeek=false;video.play().catch(()=>{});},120);
  }
}
function finishLesson(){
  if(sessionFinished)return;
  sessionFinished=true; video.pause();
  accumulatedSeconds=elapsedSeconds(); startedAt=0;
  $('lessonSection').classList.add('hidden'); $('completeSection').classList.remove('hidden');
  $('completeMessage').textContent=`${$('studentName').value.trim()} (${ $('className').value.trim() }) đã hoàn thành ${QUESTIONS.length}/${QUESTIONS.length} câu hỏi và có ${wrongAttempts} lượt trả lời sai.`;
  updateStats(); sendResult();
}
function sendResult(){
  const payload={studentName:$('studentName').value.trim(),className:$('className').value.trim(),lesson:'Xu hướng biến đổi một số tính chất của nguyên tử',completedQuestions:QUESTIONS.length,totalQuestions:QUESTIONS.length,wrongAttempts,studySeconds:accumulatedSeconds,studyTime:formatTime(accumulatedSeconds),completedAt:new Date().toISOString(),userAgent:navigator.userAgent};
  if(!GAS_WEB_APP_URL || !GAS_WEB_APP_URL.endsWith('/exec')){$('saveStatus').textContent='Chưa cấu hình đường dẫn Google Sheets.';return;}
  // text/plain là simple request, tránh preflight CORS; Apps Script vẫn nhận JSON trong postData.contents.
  fetch(GAS_WEB_APP_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)})
    .then(()=>{$('saveStatus').textContent='Đã gửi yêu cầu lưu kết quả về Google Sheets. Hãy kiểm tra trang tính để xác nhận dữ liệu.';})
    .catch(()=>{$('saveStatus').textContent='Chưa gửi được kết quả. Em hãy báo giáo viên kiểm tra kết nối mạng.';});
}
function startLesson(){
  const name=$('studentName').value.trim(), cls=$('className').value.trim();
  if(!name||!cls){$('formError').textContent='Em cần nhập đầy đủ họ tên và lớp trước khi học.';return;}
  $('formError').textContent='';
  document.querySelector('.intro').classList.add('hidden'); $('lessonSection').classList.remove('hidden');
  startedAt=Date.now(); updateStats(); timerHandle=setInterval(updateStats,1000);
  $('videoCover').classList.add('hidden'); video.currentTime=0; video.play().catch(()=>{$('videoCover').classList.remove('hidden');$('videoCover').querySelector('span').textContent='Chạm vào nút phát để bắt đầu video';});
}
$('startBtn').addEventListener('click',startLesson);
$('videoCover').addEventListener('click',()=>{if(!startedAt){startLesson();return;}video.play().catch(()=>{});$('videoCover').classList.add('hidden');});
video.addEventListener('timeupdate',()=>{
  $('timeLabel').textContent=`${formatTime(video.currentTime)} / ${formatTime(video.duration||416)}`;
  if(!isQuestionOpen&&!isAudioPlaying&&!programmaticSeek){lastSafeTime=video.currentTime;}
  if(currentIndex<QUESTIONS.length&&!isQuestionOpen&&!isAudioPlaying&&video.currentTime>=QUESTIONS[currentIndex].time){
    programmaticSeek=true; video.currentTime=QUESTIONS[currentIndex].time; lastSafeTime=QUESTIONS[currentIndex].time; setTimeout(()=>{programmaticSeek=false;},100); showQuestion();
  }
  if(currentIndex===QUESTIONS.length&&video.duration&&video.currentTime>=video.duration-0.25)finishLesson();
});
video.addEventListener('seeking',()=>{
  if(programmaticSeek||isQuestionOpen||!startedAt)return;
  // Video controls are hidden; this also blocks seek gestures/keyboard seeking on browsers that expose them.
  if(Math.abs(video.currentTime-lastSafeTime)>1.5){programmaticSeek=true;video.currentTime=lastSafeTime;setTimeout(()=>{programmaticSeek=false;},100);}
});
video.addEventListener('ended',()=>{if(currentIndex>=QUESTIONS.length)finishLesson();});
video.addEventListener('contextmenu',e=>e.preventDefault());
$('replayBtn').addEventListener('click',()=>{
  clearInterval(timerHandle); currentIndex=0;wrongAttempts=0;accumulatedSeconds=0;startedAt=0;sessionFinished=false;lastSafeTime=0;
  $('completeSection').classList.add('hidden');$('intro').classList.remove('hidden');$('intro').scrollIntoView({behavior:'smooth'});updateStats();
});
