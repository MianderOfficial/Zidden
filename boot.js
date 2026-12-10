// Подключение файлов сайта на статических страницах (/w/…/, /r/…/): здесь — актуальные метки версий.
// Создаётся tools/static.py; при обновлении сайта меняется только этот файл, а не каждая страница.
(function () { var css = ["css/style.css?v=927e2ba5"], js = ["data/categories.js?v=85db22da", "data/chars.js?v=ae4ae497", "data/words.js?v=58e1c992", "data/groups.js?v=4b81d4ce", "data/rules.js?v=a84e1c1c", "data/audio.js?v=474b0cdc", "data/radicals.js?v=0bee4f09", "data/chengyu.js?v=ac2dc432", "data/sounds.js?v=1c934381", "data/exams.js?v=6b3017a0", "js/exam.js?v=aa17bd48", "js/trainer.js?v=641e7b9e", "js/app.js?v=fdebde90"];
  css.forEach(function (h) { document.write('<link rel="stylesheet" href="' + h + '">'); });
  window.ZBOOT = function () { js.forEach(function (s) { document.write('<script src="' + s + '"><\/script>'); }); };
})();
