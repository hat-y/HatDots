function notes --description 'Pick a HatNotes note (Shoin preview): Enter read, ctrl-w write in Shoin, ctrl-e edit in nvim'
    set -l vault ~/HatNotes
    set -q HATNOTES; and set vault $HATNOTES
    for tool in shoin shoin-preview fzf
        if not command -q $tool
            echo "notes: $tool is not installed (HatDots module \"shoin\")" >&2
            return 127
        end
    end
    if not test -d $vault
        echo "notes: vault not found: $vault (set HATNOTES)" >&2
        return 1
    end

    set -l list
    if command -q fd
        set list (fd --type f --extension md . $vault --exec realpath --relative-to $vault)
    else
        set list (find $vault -type f -name '*.md' -not -path '*/.*' -printf '%P\n')
    end

    set -l result (printf '%s\n' $list | sort | fzf \
        --prompt 'HatNotes> ' \
        --expect ctrl-w,ctrl-e \
        --header 'enter: read in Shoin · ctrl-w: write in Shoin · ctrl-e: edit in nvim' \
        --preview "cd $vault; shoin-preview {}" \
        --preview-window 'right,60%,wrap')
    or return 0

    set -l key $result[1]
    set -l file $vault/$result[2]
    test -n "$result[2]"; or return 0
    switch $key
        case ctrl-w
            shoin $file
        case ctrl-e
            nvim $file
        case '*'
            shoin -R $file
    end
end
