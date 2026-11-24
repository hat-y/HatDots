-- Smoke test for lua/hatnotes/cli.lua, the headless entry point the fish
-- `notes` finder uses to create notes (ctrl-n) with the same logic as nvim.
--   nvim -u NONE -i NONE --headless -l common/nvim/tests/creation_cli_smoke.lua
local script = vim.fn.fnamemodify(debug.getinfo(1, "S").source:sub(2), ":p")
local root = vim.fs.dirname(vim.fs.dirname(vim.fs.dirname(vim.fs.dirname(script))))
local cli = root .. "/common/nvim/lua/hatnotes/cli.lua"

local vault = vim.fn.tempname()
local templates = {
  "log-tmpl.md", "know-tmpl.md", "ref-tmpl.md", "proj-tmpl.md", "libro-tmpl.md",
  "libro-sesion-tmpl.md", "materia-tmpl.md", "clase-tmpl.md", "tp-tmpl.md", "repaso-tmpl.md",
}

local function run(...)
  local result = vim.system({ "nvim", "--clean", "--headless", "-l", cli, ... }, {
    env = { HATNOTES_PATH = vault },
    text = true,
    cwd = "/",
  }):wait()
  return result.code, result.stdout, result.stderr
end

local function expect(args, code, stdout, stderr)
  local got_code, got_out, got_err = run(unpack(args))
  local label = table.concat(args, " ")
  assert(got_code == code, label .. ": exit " .. got_code .. " (want " .. code .. "), stderr: " .. got_err)
  assert(got_out == stdout, label .. ": stdout " .. vim.inspect(got_out) .. " (want " .. vim.inspect(stdout) .. ")")
  assert(got_err == stderr, label .. ": stderr " .. vim.inspect(got_err) .. " (want " .. vim.inspect(stderr) .. ")")
end

local function read(path)
  return table.concat(vim.fn.readfile(path), "\n")
end

local function tree()
  return table.concat(vim.fn.sort(vim.fn.globpath(vault, "**", true, true)), "\n")
end

local ok, err = xpcall(function()
  vim.fn.mkdir(vault .. "/7-Tmpl", "p")
  vim.fn.mkdir(vault .. "/2-Know", "p") -- exists in every HatNotes vault
  for _, name in ipairs(templates) do
    vim.fn.writefile({ name .. " {{date}} {{titulo}} {{materia}} {{num}} {{examen}}" }, vault .. "/7-Tmpl/" .. name)
  end
  local today = os.date("%Y-%m-%d")
  local subjects = vault .. "/4-Projs/Materias"

  -- usage errors change nothing
  local before = tree()
  expect({}, 2, "", "usage: hatnote new KIND [ARG...] | hatnote list subjects|books\n")
  expect({ "new", "poem" }, 2, "", "hatnote: unknown kind: poem\n")
  expect({ "new", "know" }, 2, "", "hatnote: new know needs a title\n")
  expect({ "new", "class", "nope" }, 1, "", "hatnote: no such materia: nope\n")
  expect({ "new", "session", "Nope" }, 1, "", "hatnote: no such libro: Nope\n")
  assert(tree() == before, "rejected input touched the vault")

  -- log: created once, then the same path again untouched
  local log = vault .. "/3-Logs/" .. today .. ".md"
  expect({ "new", "log" }, 0, log .. "\n", "")
  assert(read(log):find("log-tmpl.md " .. today, 1, true), "log did not render its template")
  vim.fn.writefile({ "kept" }, log)
  expect({ "new", "log" }, 0, log .. "\n", "")
  assert(read(log) == "kept", "existing log was overwritten")

  expect({ "new", "know", "Redes Neuronales" }, 0, vault .. "/2-Know/redes-neuronales.md\n", "")
  expect({ "new", "article", "Paper X" }, 0, vault .. "/6-Ref/Articulos/" .. os.date("%Y") .. "/" .. today .. " Paper X.md\n", "")
  expect({ "new", "project", "Robot" }, 0, vault .. "/4-Projs/Robot/README.md\n", "")
  expect({ "new", "book", "Dune" }, 0, vault .. "/6-Ref/Libros/Dune/metadata.md\n", "")
  expect({ "new", "session", "Dune" }, 0, vault .. "/6-Ref/Libros/Dune/sesion 1.md\n", "")
  expect({ "list", "books" }, 0, "Dune\n", "")

  -- materia: folder, index entry; again -> same note, index unchanged
  expect({ "new", "subject", "Álgebra Lineal" }, 0, subjects .. "/algebra-lineal/materia.md\n", "")
  assert(vim.fn.isdirectory(subjects .. "/algebra-lineal/material") == 1, "materia has no material folder")
  local index = read(subjects .. "/_indice.md")
  assert(index:find("[[algebra-lineal/materia|Álgebra Lineal]]", 1, true), "index entry missing")
  expect({ "new", "subject", "Álgebra Lineal" }, 0, subjects .. "/algebra-lineal/materia.md\n", "")
  assert(read(subjects .. "/_indice.md") == index, "existing materia changed the index")

  vim.fn.writefile({ "---", "nombre: Álgebra Lineal", "---" }, subjects .. "/algebra-lineal/materia.md")
  expect({ "list", "subjects" }, 0, "algebra-lineal\tÁlgebra Lineal\n", "")
  expect({ "new", "class", "algebra-lineal" }, 0, subjects .. "/algebra-lineal/clase-01.md\n", "")
  assert(read(subjects .. "/algebra-lineal/clase-01.md"):find("Álgebra Lineal 1", 1, true), "clase lacks materia name and number")
  expect({ "new", "tp", "algebra-lineal" }, 0, subjects .. "/algebra-lineal/tp-01.md\n", "")
  expect({ "new", "review", "algebra-lineal", "Parcial 1" }, 0, subjects .. "/algebra-lineal/repaso-parcial-1.md\n", "")
  expect({ "new", "review", "algebra-lineal" }, 0, subjects .. "/algebra-lineal/repaso-parcial.md\n", "")
end, debug.traceback)

vim.fn.delete(vault, "rf")
assert(ok, err)
print("creation cli smoke passed")
