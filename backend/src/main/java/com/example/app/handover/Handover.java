package com.example.app.handover;

import com.example.app.auth.User;
import com.example.app.common.Shift;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "handovers")
public class Handover {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "handover_date", nullable = false)
  private LocalDate handoverDate;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private Shift shift;

  @Column(nullable = false)
  private String body;

  @Column(name = "missing_items")
  private String missingItems;

  @ManyToOne(fetch = FetchType.EAGER, optional = false)
  @JoinColumn(name = "created_by", nullable = false, updatable = false)
  private User createdBy;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt;

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt;

  protected Handover() {}

  public Handover(
      LocalDate handoverDate, Shift shift, String body, String missingItems, User createdBy) {
    this.handoverDate = handoverDate;
    this.shift = shift;
    this.body = body;
    this.missingItems = missingItems;
    this.createdBy = createdBy;
    this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
    this.updatedAt = this.createdAt;
  }

  public void updateBody(String body) {
    this.body = body;
    this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
  }

  public Long getId() {
    return id;
  }

  public LocalDate getHandoverDate() {
    return handoverDate;
  }

  public Shift getShift() {
    return shift;
  }

  public String getBody() {
    return body;
  }

  public String getMissingItems() {
    return missingItems;
  }

  public User getCreatedBy() {
    return createdBy;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }

  public OffsetDateTime getUpdatedAt() {
    return updatedAt;
  }
}
