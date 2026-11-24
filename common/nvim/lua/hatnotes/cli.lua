-- Headless entry point to hatnotes.creation, for tools outside nvim (the fish
-- `notes` finder, ctrl-n). Same templates, paths and numbering as the nvim keys.
--   nvim --clean --headless -l cli.lua new KIND [ARG...]   prints the note path
--   nvim --clean --headless -l cli.lua list subjects        "slug<TAB>name" lines
--   nvim --clean --headless -l cli.lua list books           one book per line
-- KIND: log | know TITLE | article TITLE | project TITLE | book TITLE |
--       session BOOK | subject NAME | class SLUG | tp SLUG | review SLUG [EXAM]
-- The vault is $HATNOTES_PATH (default ~/HatNotes). Exit 2: usage, 1: failure.
local script = debug.getinfo(1, "S").source:sub(2)
local lua_dir = vim.fs.dirname(vim.fs.dirname(vim.fn.fnamemodify(script, ":p")))
package.path = lua_dir .. "/?.lua;" .. lua_dir .. "/?/init.lua;" .. package.path

local function fail(code, message)
  io.stderr:write(message, "\n")
  os.exit(code)
end

local usage = "usage: hatnote new KIND [ARG...] | hatnote list subjects|books"
local needs = {
  know = "a title", article = "a title", project = "a title", book = "a title",
  session = "a libro", subject = "a name", class = "a materia", tp = "a materia", review = "a materia",
}

local args = _G.arg or {}
local creation = require("hatnotes.creation")

if args[1] == "list" and args[2] == "subjects" then
  for _, subject in ipairs(creation.subjects() or {}) do
    io.stdout:write(subject.slug, "\t", subject.name, "\n")
  end
  os.exit(0)
elseif args[1] == "list" and args[2] == "books" then
  for _, book in ipairs(creation.books()) do
    io.stdout:write(book, "\n")
  end
  os.exit(0)
elseif args[1] ~= "new" or not args[2] then
  fail(2, usage)
end

local kind = args[2]
local create = creation.create[kind]
if not create then fail(2, "hatnote: unknown kind: " .. kind) end
if needs[kind] and (args[3] or "") == "" then
  fail(2, "hatnote: new " .. kind .. " needs " .. needs[kind])
end

local ok, path = pcall(create, args[3], args[4])
if not ok then fail(1, "hatnote: " .. tostring(path)) end
io.stdout:write(path, "\n")
os.exit(0)
