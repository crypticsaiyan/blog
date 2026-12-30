# Adds width/height to local images (so the page does not jump as they load)
# and lazy-loads every image except the first on the page, which is usually
# visible right away. Sizes are read from the file headers, no gem needed.
module Blog
  module Images
    # [width, height], or nil for formats not handled here
    def self.size(path)
      data = File.binread(path)
      if data.start_with?("\x89PNG".b)
        data[16, 8].unpack("N2")
      elsif data.start_with?("GIF8")
        data[6, 4].unpack("v2")
      elsif data.start_with?("RIFF") && data[8, 4] == "WEBP"
        webp_size(data)
      elsif data.start_with?("\xFF\xD8".b)
        jpeg_size(data)
      end
    end

    def self.webp_size(data)
      case data[12, 4]
      when "VP8X"
        [24, 27].map { |i| (data[i, 3] + "\0").unpack1("V") + 1 }
      when "VP8L"
        bits = data[21, 4].unpack1("V")
        [(bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1]
      when "VP8 "
        data[26, 4].unpack("v2").map { |n| n & 0x3FFF }
      end
    end

    # walk the segments up to the frame header (SOF), which holds the size
    def self.jpeg_size(data)
      pos = 2
      while pos + 9 < data.bytesize && data.getbyte(pos) == 0xFF
        marker = data.getbyte(pos + 1)
        if (0xC0..0xCF).cover?(marker) && ![0xC4, 0xC8, 0xCC].include?(marker)
          return data[pos + 5, 4].unpack("n2").reverse
        end
        pos += 2 + data[pos + 2, 2].unpack1("n")
      end
      nil
    end
  end
end

Jekyll::Hooks.register [:pages, :documents], :post_render do |doc|
  next unless doc.output_ext == ".html"

  first = true
  doc.output = doc.output.gsub(/<img\s[^>]*>/i) do |tag|
    attrs = +""
    src = tag[%r{\ssrc="(/[^/"][^"]*)"}i, 1]
    path = src && File.join(doc.site.source, src)
    if path && File.file?(path) && tag !~ /\s(width|height)=/i
      width, height = Blog::Images.size(path)
      attrs << %( width="#{width}" height="#{height}") if width && height
    end
    attrs << ' loading="lazy" decoding="async"' unless first || tag =~ /\sloading=/i
    first = false
    tag.sub(%r{\s*/?>\z}) { |close| attrs + close }
  end
end
