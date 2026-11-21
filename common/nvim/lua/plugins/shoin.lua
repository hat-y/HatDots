-- Shoin (github.com/nol00p/Shoin): open the current Markdown note in a
-- distraction-free reader/writer, in a floating terminal over nvim.
--
--   <leader>mr  read it   (shoin -R: j/k scroll, gf follows [[links]], q quits)
--   <leader>mw  write it  (shoin: zen editing; :wq to come back)
--
-- Optional: nothing is mapped unless `shoin` is on PATH (HatDots module
-- "shoin"). When Shoin closes, the buffer is reloaded so edits made there show.

local function open_in_shoin(read_only)
	local file = vim.api.nvim_buf_get_name(0)
	if file == "" then
		vim.notify("Save the note first", vim.log.levels.WARN)
		return
	end
	vim.cmd("silent! update") -- Shoin works on the file on disk
	local source_buf = vim.api.nvim_get_current_buf()

	local cmd = read_only and { "shoin", "-R", file } or { "shoin", file }
	local term = Snacks.terminal.open(cmd, {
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
				if vim.api.nvim_buf_is_valid(source_buf) then
					vim.api.nvim_buf_call(source_buf, function()
						vim.cmd("checktime")
					end)
				end
			end)
		end,
	})
end

return {
	{
		"folke/snacks.nvim",
		keys = function(_, keys)
			if vim.fn.executable("shoin") ~= 1 then
				return keys
			end
			vim.list_extend(keys, {
				{ "<leader>mr", function() open_in_shoin(true) end, ft = "markdown", desc = "Read in Shoin" },
				{ "<leader>mw", function() open_in_shoin(false) end, ft = "markdown", desc = "Write in Shoin (zen)" },
			})
			return keys
		end,
	},
}
