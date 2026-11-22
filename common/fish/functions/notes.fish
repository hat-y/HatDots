function notes --description 'Find a HatNotes note by name or content and open it in Shoin'
    # notes [-g|--grep] [-l|--loop] [QUERY]
    #   enter: read in Shoin   ctrl-w: write in Shoin   ctrl-e: edit in nvim (at the match)
    #   ctrl-g: switch between searching names and searching inside the notes (ripgrep)
    #   --loop: come back to the finder after closing the note; Esc leaves
    argparse g/grep l/loop h/help -- $argv; or return 2
    if set -q _flag_help
        echo "usage: notes [-g|--grep] [-l|--loop] [QUERY]"
        return 0
    end

    set -l vault ~/HatNotes
    set -q HATNOTES; and set vault $HATNOTES
    for tool in shoin shoin-preview fzf rg
        if not command -q $tool
            echo "notes: $tool is not installed (HatDots module \"shoin\")" >&2
            return 127
        end
    end
    if not test -d $vault
        echo "notes: vault not found: $vault (set HATNOTES)" >&2
        return 1
    end

    set -l mode files
    set -q _flag_grep; and set mode grep
    set -l query (string join ' ' -- $argv)
    set -l keys 'enter: read · ctrl-w: write · ctrl-e: nvim · ctrl-g:'
    set -l rg_cmd 'rg --line-number --no-heading --color=always --smart-case --glob "*.md" --'

    while true
        set -l result
        if test $mode = files
            set result (rg --files --glob '*.md' $vault | string replace -- "$vault/" '' | sort | fzf \
                --prompt 'HatNotes> ' --query "$query" --print-query \
                --expect ctrl-w,ctrl-e,ctrl-g \
                --header "$keys search inside notes" \
                --preview "cd $vault; shoin-preview {}" \
                --preview-window 'right,60%,wrap')
        else
            set result (cd $vault; fzf --disabled --ansi \
                --prompt 'inside notes> ' --query "$query" --print-query \
                --expect ctrl-w,ctrl-e,ctrl-g \
                --header "$keys search note names" \
                --bind "start:reload:$rg_cmd {q} || true" \
                --bind "change:reload:sleep 0.1; $rg_cmd {q} || true" \
                --delimiter : \
                --preview "rg --color=always --line-number --smart-case --context 4 -- {q} {1}" \
                --preview-window 'right,60%,wrap')
        end
        # Esc or no selection: leave
        if test (count $result) -lt 3
            return 0
        end

        set query $result[1]
        set -l key $result[2]
        if test "$key" = ctrl-g
            test $mode = files; and set mode grep; or set mode files
            continue
        end

        # grep lines are "path:line:text"; file names may contain ':' themselves
        set -l file $vault/$result[3]
        set -l line 1
        if test $mode = grep
            set -l parts (string split -m 2 : -- $result[3])
            set file $vault/$parts[1]
            string match -qr '^\d+$' -- "$parts[2]"; and set line $parts[2]
        end

        switch $key
            case ctrl-w
                shoin $file
            case ctrl-e
                nvim +$line $file
            case '*'
                shoin -R $file
        end
        set -q _flag_loop; or return 0
    end
end
