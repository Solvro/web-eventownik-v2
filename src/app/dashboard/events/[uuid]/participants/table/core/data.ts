import type {
  FlattenedParticipant,
  Participant,
  ParticipantAttributeValueType,
} from "@/types/participant";

export function flattenParticipants(participants: Participant[]) {
  return participants.map((participant) => {
    return flattenParticipant(participant);
  });
}

export function flattenParticipant(
  participant: Participant,
  wasExpanded = false,
) {
  const flattenedParticipant: FlattenedParticipant = {
    uuid: participant.uuid,
    email: participant.email,
    createdAt: participant.createdAt,
    gdprConsent: participant.gdprConsent,
    gdprConsentAt: participant.gdprConsentAt,
    mode: "view",
    wasExpanded,
    companionOfEmail: participant.companionOf?.email ?? null,
    companionEmails: (participant.companions ?? [])
      .map((companion) => companion.email)
      .join(", "),
  };

  for (const attribute of participant.attributes) {
    flattenedParticipant[attribute.uuid] = Array.isArray(attribute.value)
      ? attribute.value.join(",")
      : (attribute.value as ParticipantAttributeValueType);
  }
  return flattenedParticipant;
}
