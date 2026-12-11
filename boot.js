// Подключение файлов сайта на статических страницах (/w/…/, /r/…/): здесь — актуальные метки версий.
// Создаётся tools/static.py; при обновлении сайта меняется только этот файл, а не каждая страница.
(function () { var css = ["css/style.css?v=b25251c2"], js = ["data/categories.js?v=85db22da", "data/chars.js?v=43edc3c1", "data/words.js?v=a34f26d9", "data/groups.js?v=4b81d4ce", "data/rules.js?v=45d90f32", "data/audio.js?v=ba889747", "data/radicals.js?v=0bee4f09", "data/chengyu.js?v=cc1dca05", "data/sounds.js?v=02119c49", "data/exams.js?v=6b3017a0", "js/exam.js?v=aa17bd48", "js/trainer.js?v=641e7b9e", "js/app.js?v=8a45bc66"];
  css.forEach(function (h) { document.write('<link rel="stylesheet" href="' + h + '">'); });
  window.ZBOOT = function () { js.forEach(function (s) { document.write('<script src="' + s + '"><\/script>'); }); };
})();
