# frozen_string_literal: true
require "nokogiri"

module PostSections
  # Read the IDs Kramdown already assigned, including duplicate-title suffixes.
  def post_sections(html)
    doc = Nokogiri::HTML5.fragment(html)
    headings = doc.css("h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]").reject do |node|
      node["id"].empty? || node.text.strip.empty? ||
        node.ancestors.any? { |el| %w[blockquote pre aside nav details].include?(el.name) }
    end
    # Use the first two ranks present, even if the article starts at h2.
    levels = headings.map(&:name).uniq.sort.first(2)
    headings.filter_map do |node|
      next unless levels.include?(node.name)

      { "id" => node["id"], "label" => node.text.strip.gsub(/\s+/, " "),
        "child" => node.name != levels.first }
    end
  end
end

Liquid::Template.register_filter(PostSections)
