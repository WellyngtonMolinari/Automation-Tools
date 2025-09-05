
from jinja2 import Environment, FileSystemLoader
import os
import subprocess

def render_report(template_name: str, data: dict):
    template_dir = os.path.join(os.path.dirname(__file__), "templates")
    env = Environment(loader=FileSystemLoader(template_dir))
    template = env.get_template(template_name)
    return template.render(data)

def generate_pdf_report(content: str, output_path: str):
    # Save markdown content to a temporary file
    temp_md_path = output_path.replace(".pdf", ".md")
    with open(temp_md_path, "w") as f:
        f.write(content)

    # Use manus-md-to-pdf to convert markdown to PDF
    try:
        subprocess.run(["manus-md-to-pdf", temp_md_path, output_path], check=True)
        print(f"PDF report saved to {output_path}")
    except subprocess.CalledProcessError as e:
        print(f"Error generating PDF: {e}")
    finally:
        os.remove(temp_md_path) # Clean up temporary markdown file


