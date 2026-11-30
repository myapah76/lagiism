package com.lagiism.analytics.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "site_visits")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SiteVisit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "visitor_id", nullable = false, length = 64)
    private String visitorId;

    @Column(name = "path", nullable = false, length = 255)
    private String path;

    @Column(name = "visit_date", nullable = false)
    private LocalDate visitDate;

    @Column(name = "visited_at", nullable = false)
    private Instant visitedAt;
}
