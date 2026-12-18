// Подключение файлов сайта на статических страницах (/w/…/, /r/…/): здесь — актуальные метки версий.
// Создаётся tools/static.py; при обновлении сайта меняется только этот файл, а не каждая страница.
(function () { var css = ["css/style.css?v=e9494e8a"], js = ["data/categories.js?v=85db22da", "data/chars.js?v=43edc3c1", "data/words.js?v=a7b527c2", "data/groups.js?v=4b81d4ce", "data/rules.js?v=45d90f32", "data/audio.js?v=d8a02c8b", "data/radicals.js?v=0bee4f09", "data/chengyu.js?v=cc1dca05", "data/sounds.js?v=02119c49", "data/exams.js?v=5be86d6f", "data/names.js?v=246f6d75", "data/sheet.js?v=2de770b0", "js/kim.js?v=46df02a2", "js/exam.js?v=25bc3f8f", "js/trainer.js?v=e44edabf", "js/app.js?v=3bb3ce61"];
  css.forEach(function (h) { document.write('<link rel="stylesheet" href="' + h + '">'); });
  window.ZBOOT = function () { js.forEach(function (s) { document.write('<script src="' + s + '"><\/script>'); }); };
})();
