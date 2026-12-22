// The page's entry. For now the page is a placeholder: the editor is not built yet, and this
// says so, names the build, and points at the prototype.

const build = document.getElementById('build');
if (build) build.textContent = `Build ${__BUILD__}`;
