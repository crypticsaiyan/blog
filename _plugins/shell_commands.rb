# Rouge's shell lexer only colors commands it has in a fixed list (cd,
# mkdir, grep...), so things like `bun`, `npm` or `git` stay plain text.
# This walks the token stream and marks the first plain word in command
# position as a builtin too: start of a line, or after &&, ||, |, ; or a
# keyword like `then`/`do`.
require "rouge"

module ShellCommandHighlight
  SEPARATORS = %w(&& || | ; &).freeze
  COMMAND_KEYWORDS = %w(if then do else elif while until time !).freeze

  def stream_tokens(str, &blk)
    at_command = true
    continued = false # previous token was a trailing `\`

    super(str) do |tok, val|
      text = val.strip

      if text.empty?
        at_command = true if val.include?("\n") && !continued
      elsif SEPARATORS.include?(text)
        at_command = true
      elsif tok == Rouge::Token::Tokens::Keyword
        at_command = COMMAND_KEYWORDS.include?(text) || val.include?("\n")
      elsif at_command && tok == Rouge::Token::Tokens::Text
        tok = Rouge::Token::Tokens::Name::Builtin
        at_command = false
      else
        at_command = tok == Rouge::Token::Tokens::Comment
      end

      continued = tok == Rouge::Token::Tokens::Literal::String::Escape && val == "\\"
      blk.call(tok, val)
    end
  end
end

# RegexLexer overrides `prepend` for its state DSL, so call Module's version
Module.instance_method(:prepend).bind_call(Rouge::Lexers::Shell, ShellCommandHighlight)
