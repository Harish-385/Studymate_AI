import fitz  # PyMuPDF
import ollama
import base64
import os
import docx
from pptx import Presentation


def extract_text_from_pdf(pdf_path: str) -> str:
    """
    Intelligently reads a PDF. 
    If it's a digital PDF, it extracts text instantly.
    If it's a scanned PDF (images), it uses llama3.2-vision to transcribe it.
    """
    print(f"Processing PDF: {pdf_path}")
    doc = fitz.open(pdf_path)
    full_text = ""
    
    # Heuristic: If the entire PDF has less than 100 characters of text, 
    # it's almost certainly a scanned image document.
    total_digital_text = ""
    for page in doc:
        total_digital_text += page.get_text()
        
    is_scanned = len(total_digital_text.strip()) < 100
    
    if not is_scanned:
        print("Detected Digital PDF. Extracting text directly...")
        return total_digital_text

    print("Detected Scanned PDF. Booting up Vision Agent...")
    
    # Process page by page as images
    for page_num in range(len(doc)):
        page = doc.load_page(page_num)
        # Render the page to a high-quality image
        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
        image_bytes = pix.tobytes("png")
        
        # Convert to base64 for Ollama
        image_b64 = base64.b64encode(image_bytes).decode('utf-8')
        
        print(f"Transcribing page {page_num + 1} with llama3.2-vision...")
        
        response = ollama.chat(
            model='llama3.2-vision',
            messages=[{
                'role': 'user',
                'content': 'You are an expert OCR system. Read this page and output ONLY the raw text you see exactly as it is written. Do not add any conversational filler.',
                'images': [image_b64]
            }]
        )
        
        page_text = response['message']['content']
        full_text += page_text + "\n\n"
        
    return full_text

def extract_text_from_pptx(pptx_path: str) -> str:
    """
    Extracts raw text from PowerPoint (.pptx) presentation slides.
    Handles text boxes, tables, and grouped shapes.
    """
    print(f"Extracting PPTX text: {pptx_path}")
    prs = Presentation(pptx_path)
    text_runs = []
    
    def extract_text_from_shape(shape, slide_text):
        # 1. Standard text frame (Textboxes, shapes with text)
        if shape.has_text_frame:
            if shape.text.strip():
                slide_text.append(shape.text.strip())
                
        # 2. Table cells
        if shape.has_table:
            for row in shape.table.rows:
                for cell in row.cells:
                    if cell.text.strip():
                        slide_text.append(cell.text.strip())
                        
        # 3. Grouped shapes (shape_type 6 corresponds to MSO_SHAPE_TYPE.GROUP)
        if hasattr(shape, "shape_type") and shape.shape_type == 6:
            try:
                for sub_shape in shape.shapes:
                    extract_text_from_shape(sub_shape, slide_text)
            except Exception as e:
                print(f"Error reading subshape: {e}")

    for slide_idx, slide in enumerate(prs.slides):
        slide_text = []
        for shape in slide.shapes:
            extract_text_from_shape(shape, slide_text)
        if slide_text:
            text_runs.append(f"--- Slide {slide_idx + 1} ---\n" + "\n".join(slide_text))
            
    return "\n\n".join(text_runs)

def extract_text_from_docx(docx_path: str) -> str:
    """
    Extracts raw text from Word (.docx) document paragraphs.
    """
    print(f"Extracting DOCX text: {docx_path}")
    doc = docx.Document(docx_path)
    full_text = []
    for para in doc.paragraphs:
        if para.text.strip():
            full_text.append(para.text.strip())
    return "\n\n".join(full_text)

def extract_text_from_file(file_path: str, filename: str) -> str:
    """
    Main entrypoint that routes the document path to its appropriate extractor
    based on the file extension.
    """
    ext = os.path.splitext(filename)[1].lower()
    if ext == '.pdf':
        return extract_text_from_pdf(file_path)
    elif ext == '.pptx' or ext == '.ppt':
        return extract_text_from_pptx(file_path)
    elif ext == '.docx' or ext == '.doc':
        return extract_text_from_docx(file_path)
    else:
        raise ValueError(f"Unsupported file format: {ext}")

