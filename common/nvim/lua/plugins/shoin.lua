-- Shoin (github.com/nol00p/Shoin): open Markdown notes in a distraction-free
-- reader/writer, in a floating terminal over nvim.
--
--   <leader>mr  read the current note   (shoin -R: j/k scroll, gf follows [[links]], q quits)
--   <leader>mw  write the current note  (shoin: zen editing; :wq to come back)
--   Telescope, any picker (find_files, live_grep, ObsidianSearch,
--   ObsidianQuickSwitch...):  <M-r> read the selection in Shoin, <M-w> write it
--
-- Optional: nothing is mapped unless `shoin` is on PATH (HatDots module
-- "shoin"). When Shoin closes, open buffers are reloaded so its edits show.

local function shoin_installed()
	return vim.fn.executable("shoin") == 1
end

local function open_in_shoin(file, read_only)
	if not file or file == "" then
		vim.notify("Shoin: no file", vim.log.levels.WARN)
		return
	end
	local ext = file:match("%.(%w+)$")
	if ext ~= "md" and ext ~= "txt" then
		vim.notify("Shoin opens .md and .txt files only: " .. vim.fn.fnamemodify(file, ":t"), vim.log.levels.WARN)
		return
	end

	-- Shoin resolves [[links]] from where it starts (transclude.root = "."),
	-- so a HatNotes note opens from the vault root: links reach every folder.
	local vault = vim.fs.normalize(vim.env.HATNOTES or "~/HatNotes")
	file = vim.fs.normalize(vim.fn.fnamemodify(file, ":p"))
	local cwd = vim.startswith(file, vault .. "/") and vault or vim.fs.dirname(file)

	local cmd = read_only and { "shoin", "-R", file } or { "shoin", file }
	local term = Snacks.terminal.open(cmd, {
		cwd = cwd,
		auto_close = true,
		interactive = true,
		win = { style = "float", width = 0.9, height = 0.9, border = "rounded", title = " Shoin " },
	})

	-- Shoin is modal like Vim: Esc must reach it, not the global
	-- "t <Esc> -> normal mode" mapping from config/keymaps.lua.
	vim.keymap.set("t", "<Esc>", "<Esc>", { buffer = term.buf, desc = "Esc to Shoin" })

	vim.api.nvim_create_autocmd("TermClose", {
		buffer = term.buf,
		once = true,
		callback = function()
			vim.schedule(function()
				vim.cmd("silent! checktime")
			end)
		end,
	})
end

local function open_current(read_only)
	local file = vim.api.nvim_buf_get_name(0)
	if file == "" then
		vim.notify("Save the note first", vim.log.levels.WARN)
		return
	end
	vim.cmd("silent! update") -- Shoin works on the file on disk
	open_in_shoin(file, read_only)
end

-- Telescope action: close the picker and open the selected entry in Shoin.
local function telescope_open(read_only)
	return function(prompt_bufnr)
		local entry = require("telescope.actions.state").get_selected_entry()
		local file = entry and require("telescope.from_entry").path(entry, false, false)
		require("telescope.actions").close(prompt_bufnr)
		vim.schedule(function()
			open_in_shoin(file, read_only)
		end)
	end
end

return {
	{
		"folke/snacks.nvim",
		keys = function(_, keys)
			if not shoin_installed() then
				return keys
			end
			vim.list_extend(keys, {
				{ "<leader>mr", function() open_current(true) end, ft = "markdown", desc = "Read in Shoin" },
				{ "<leader>mw", function() open_current(false) end, ft = "markdown", desc = "Write in Shoin (zen)" },
			})
			return keys
		end,
	},
	{
		-- Added per prompt (FileType TelescopePrompt) rather than through opts:
		-- plugins/telescope.lua calls telescope.setup() with its own table.
		"nvim-telescope/telescope.nvim",
		optional = true,
		init = function()
			if not shoin_installed() then
				return
			end
			vim.api.nvim_create_autocmd("FileType", {
				pattern = "TelescopePrompt",
				group = vim.api.nvim_create_augroup("hatdots_shoin_telescope", { clear = true }),
				callback = function(ev)
					for _, mode in ipairs({ "i", "n" }) do
						vim.keymap.set(mode, "<M-r>", function() telescope_open(true)(ev.buf) end,
							{ buffer = ev.buf, desc = "Read in Shoin" })
						vim.keymap.set(mode, "<M-w>", function() telescope_open(false)(ev.buf) end,
							{ buffer = ev.buf, desc = "Write in Shoin" })
					end
				end,
			})
		end,
	},
}
