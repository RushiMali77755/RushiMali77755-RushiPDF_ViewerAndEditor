package com.rushi.pdf.document.service;

import com.rushi.pdf.common.exception.ResourceNotFoundException;
import com.rushi.pdf.document.domain.Document;
import com.rushi.pdf.document.dto.CreateDocumentRequest;
import com.rushi.pdf.document.dto.DocumentResponse;
import com.rushi.pdf.document.dto.SaveDocumentStateRequest;
import com.rushi.pdf.document.repository.DocumentRepository;
import com.rushi.pdf.security.CurrentUserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final CurrentUserService currentUserService;

    public DocumentService(DocumentRepository documentRepository, CurrentUserService currentUserService) {
        this.documentRepository = documentRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> listMyDocuments() {
        UUID userId = currentUserService.currentUserId();
        return documentRepository.findAllByUserIdOrderByUpdatedAtDesc(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public DocumentResponse createDocument(CreateDocumentRequest request) {
        UUID userId = currentUserService.currentUserId();
        Document document = new Document();
        document.setUserId(userId);
        document.setFileUrl(request.fileUrl().trim());
        document.setFileName(request.fileName() == null ? null : request.fileName().trim());
        document.setEditingStateJson("{}");
        document.setLastPage(1);
        document.setZoomLevel(java.math.BigDecimal.ONE);

        Document saved = documentRepository.save(document);
        return toResponse(saved);
    }

    @Transactional
    public DocumentResponse saveState(UUID documentId, SaveDocumentStateRequest request) {
        UUID userId = currentUserService.currentUserId();
        Document document = documentRepository.findByIdAndUserId(documentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found."));

        document.setEditingStateJson(request.editingStateJson());
        document.setLastPage(request.lastPage());
        document.setZoomLevel(request.zoomLevel());

        Document updated = documentRepository.save(document);
        return toResponse(updated);
    }

    private DocumentResponse toResponse(Document document) {
        return new DocumentResponse(
                document.getId(),
                document.getFileUrl(),
                document.getFileName(),
                document.getEditingStateJson(),
                document.getLastPage(),
                document.getZoomLevel(),
                document.getUpdatedAt()
        );
    }
}
