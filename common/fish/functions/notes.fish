function notes --description 'Find a HatNotes note by name or content and open it in Shoin'
    # notes [-g|--grep] [-l|--loop] [-n|--new] [QUERY]
    #   enter: read in Shoin   ctrl-w: write in Shoin   ctrl-e: edit in nvim (at the match)
    #   ctrl-n: new note (log, concepto, materia, clase, TP...) from the HatNotes
    #           templates, same as nvim's <leader>on*/om*/ol*, written in Shoin
    #   ctrl-g: switch between searching names and searching inside the notes (ripgrep)
    #   --new: skip the finder: create a note from the menu, write it in Shoin, exit
    #   --loop: come back to the finder after closing the note; Esc leaves
    argparse g/grep l/loop n/new h/help -- $argv; or return 2
    if set -q _flag_help
        echo "usage: notes [-g|--grep] [-l|--loop] [-n|--new] [QUERY]"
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

    if set -q _flag_new
        __notes_new $vault; and shoin $__notes_created
        return 0
    end

    set -l mode files
    set -q _flag_grep; and set mode grep
    set -l query (string join ' ' -- $argv)
    set -l keys 'enter: read · ctrl-w: write · ctrl-e: nvim · ctrl-n: new · ctrl-g:'
    set -l rg_cmd 'rg --line-number --no-heading --color=always --smart-case --glob "*.md" --'

    while true
        set -l result
        if test $mode = files
            set result (rg --files --glob '*.md' $vault | string replace -- "$vault/" '' | sort | fzf \
                --prompt 'HatNotes> ' --query "$query" --print-query \
                --expect ctrl-w,ctrl-e,ctrl-g,ctrl-n \
                --header "$keys search inside notes" \
                --preview "cd $vault; shoin-preview {}" \
                --preview-window 'right,60%,wrap')
        else
            set result (cd $vault; fzf --disabled --ansi \
                --prompt 'inside notes> ' --query "$query" --print-query \
                --expect ctrl-w,ctrl-e,ctrl-g,ctrl-n \
                --header "$keys search note names" \
                --bind "start:reload:$rg_cmd {q} || true" \
                --bind "change:reload:sleep 0.1; $rg_cmd {q} || true" \
                --delimiter : \
                --preview "rg --color=always --line-number --smart-case --context 4 -- {q} {1}" \
                --preview-window 'right,60%,wrap')
        end
        # ctrl-n works with or without a match: create, write it, come back
        if test "$result[2]" = ctrl-n
            set query $result[1]
            if __notes_new $vault
                shoin $__notes_created
                set -q _flag_loop; or return 0
            end
            continue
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

# Ask for one line of text in fzf (same look as the finder). Esc cancels.
function __notes_ask --argument-names label
    set -l out (printf '' | fzf --print-query --prompt "$label" --no-info \
        --header 'enter: ok · esc: back')
    test $status -eq 130; and return 1
    printf '%s\n' $out[1]
end

# ctrl-n in `notes`: pick a note type, ask what it needs and create it with
# nvim's hatnotes.creation (lua/hatnotes/cli.lua), so templates, paths and
# numbering match the nvim keys. Sets $__notes_created to the new note.
function __notes_new --argument-names vault
    set -g __notes_created
    set -l cli ~/.config/nvim/lua/hatnotes/cli.lua
    if not test -f $cli
        echo "notes: $cli not found (HatDots nvim config)" >&2
        read -P 'enter: back ' _
        return 1
    end
    set -l hatnote env HATNOTES_PATH=$vault nvim --clean --headless -l $cli

    set -l kind (printf '%s\t%s\n' \
        log 'Log diario (3-Logs, hoy)' \
        know 'Concepto (2-Know)' \
        article 'Artículo (6-Ref/Articulos)' \
        project 'Proyecto (4-Projs)' \
        book 'Libro (6-Ref/Libros)' \
        session 'Sesión de lectura (de un libro)' \
        subject 'Materia (4-Projs/Materias)' \
        class 'Clase (de una materia)' \
        tp 'TP (de una materia)' \
        review 'Repaso / Parcial (de una materia)' |
        fzf --prompt 'New note> ' --delimiter \t --with-nth 2 --no-sort \
            --header 'enter: create · esc: back' | string split -f1 \t)
    test -n "$kind"; or return 1

    set -l args
    switch $kind
        case know article project book subject
            set -l label Materia
            switch $kind
                case know; set label Concepto
                case article; set label Artículo
                case project; set label Proyecto
                case book; set label Libro
            end
            set -l title (__notes_ask "$label: "); or return 1
            test -n "$title"; or return 1
            set args $title
        case session
            set -l book ($hatnote list books | fzf --prompt 'Libro> ' \
                --header 'no books? create one with Libro · esc: back')
            test -n "$book"; or return 1
            set args $book
        case class tp review
            set -l subject ($hatnote list subjects | fzf --prompt 'Materia> ' \
                --delimiter \t --with-nth 2 \
                --header 'no materias? create one with Materia · esc: back' | string split -f1 \t)
            test -n "$subject"; or return 1
            set args $subject
            if test $kind = review
                set -l exam (__notes_ask 'Tipo (Parcial 1/Parcial 2/Final, enter: Parcial): '); or return 1
                set -a args $exam
            end
    end

    set -l path ($hatnote new $kind $args)
    if test $status -ne 0; or test -z "$path"
        read -P 'enter: back ' _
        return 1
    end
    set -g __notes_created $path
end
