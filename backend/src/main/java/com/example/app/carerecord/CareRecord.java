package com.example.app.carerecord;

import com.example.app.auth.User;
import com.example.app.common.Shift;
import com.example.app.resident.Resident;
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
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "care_records")
public class CareRecord {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.EAGER, optional = false)
  @JoinColumn(name = "resident_id", nullable = false)
  private Resident resident;

  @Column(name = "recorded_at", nullable = false)
  private OffsetDateTime recordedAt;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private Shift shift;

  @Column(nullable = false)
  private String content;

  @ManyToOne(fetch = FetchType.EAGER, optional = false)
  @JoinColumn(name = "created_by", nullable = false, updatable = false)
  private User createdBy;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt;

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt;

  protected CareRecord() {}

  public CareRecord(
      Resident resident, OffsetDateTime recordedAt, Shift shift, String content, User createdBy) {
    this.resident = resident;
    this.recordedAt = recordedAt;
    this.shift = shift;
    this.content = content;
    this.createdBy = createdBy;
    this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
    this.updatedAt = this.createdAt;
  }

  public void update(Resident resident, OffsetDateTime recordedAt, Shift shift, String content) {
    this.resident = resident;
    this.recordedAt = recordedAt;
    this.shift = shift;
    this.content = content;
    this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
  }

  public Long getId() {
    return id;
  }

  public Resident getResident() {
    return resident;
  }

  public OffsetDateTime getRecordedAt() {
    return recordedAt;
  }

  public Shift getShift() {
    return shift;
  }

  public String getContent() {
    return content;
  }

  public User getCreatedBy() {
    return createdBy;
  }
}
