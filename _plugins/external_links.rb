# Opens links to other sites in a new tab. Links within the blog (relative
# urls, #anchors, or the site's own url) keep opening in the same tab.
Jekyll::Hooks.register [:pages, :documents], :post_render do |doc|
  next unless doc.output_ext == ".html"

  own_host = URI(doc.site.config["url"].to_s).host

  doc.output = doc.output.gsub(/<a\s[^>]*>/i) do |tag|
    host = tag[%r{\shref=["']https?://([^/"'?#:]+)}i, 1]
    next tag if host.nil? || host == own_host || tag =~ /\starget=/i

    rel = tag =~ /\srel=/i ? "" : ' rel="noopener"'
    tag.sub(/>\z/, " target=\"_blank\"#{rel}>")
  end
end
