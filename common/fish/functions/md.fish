function md --description 'Show Markdown rendered by Shoin: md FILE... or cmd | md'
    if not command -q shoin
        echo "md: shoin is not installed (HatDots module \"shoin\")" >&2
        return 127
    end
    if test (count $argv) -eq 0
        if isatty stdin
            echo "usage: md FILE...   or   command | md" >&2
            return 2
        end
        shoin -p --pager
        return
    end
    for file in $argv
        shoin -p --pager $file; or return
    end
end
